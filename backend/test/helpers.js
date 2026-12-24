const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const { PGlite } = require("@electric-sql/pglite");
const { PGLiteSocketServer } = require("@electric-sql/pglite-socket");
const { Pool } = require("pg");
const { createApp } = require("../src/app");
const { loadConfig } = require("../src/config");

const TEST_PASSWORD = "test-lozinka-za-lokalnu-bazu";
const TEST_ENV = {
  DATABASE_URL: "postgresql://test@127.0.0.1/test",
  JWT_SECRET: "samo-za-testove-".repeat(3),
  EMAIL_USER: "test@example.test",
  EMAIL_PASS: "test",
  APP_BASE_URL: "http://localhost",
  CORS_ORIGINS: "https://web.example.test",
  ADMIN_EMAILS: "admin@example.test",
};

async function startDatabase() {
  const db = await PGlite.create();
  await db.exec(
    fs.readFileSync(path.join(__dirname, "../db/schema.sql"), "utf8")
  );
  const socket = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
  await socket.start();
  const [host, port] = socket.getServerConn().split(":");
  const pool = new Pool({
    host,
    port: Number(port),
    user: "postgres",
    database: "postgres",
    max: 1,
  });
  return {
    pool,
    async stop() {
      await pool.end();
      await socket.stop();
      await db.close();
    },
  };
}

// Pokreće ceo server nad privremenom PostgreSQL bazom u memoriji.
async function startTestServer({ limits } = {}) {
  const database = await startDatabase();
  const { pool } = database;
  const config = loadConfig(TEST_ENV);
  Object.assign(
    config.limits,
    { registerPerIp: 1000, registerPerEmail: 1000, loginPerIp: 1000 },
    limits
  );
  const mails = [];
  const sendMail = async (to, template, data) =>
    void mails.push({ to, template, ...data });

  const { server, io, auth } = createApp({ pool, sendMail, config });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}`;

  async function request(method, route, { user, body, headers } = {}) {
    const res = await fetch(url + route, {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(user && { Authorization: `Bearer ${user.token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, text, json };
  }

  const hash = bcrypt.hashSync(TEST_PASSWORD, 4);
  async function createUser(name, role = "turista", verified = true) {
    const email = `${name}@example.test`;
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, name, role, is_verified)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [email, hash, name, role, verified]
    );
    const user = { id: rows[0].id, email, name };
    return { ...user, token: auth.signSession(user) };
  }

  return {
    url,
    pool,
    config,
    mails,
    request,
    createUser,
    async stop() {
      await io.close();
      await database.stop();
    },
  };
}

module.exports = { startTestServer, startDatabase, TEST_PASSWORD, TEST_ENV };
