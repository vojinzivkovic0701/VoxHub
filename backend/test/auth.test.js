const assert = require("node:assert/strict");
const { after, before, describe, it } = require("node:test");
const jwt = require("jsonwebtoken");
const { createVerificationToken } = require("../src/auth");
const { startTestServer, TEST_PASSWORD } = require("./helpers");

describe("A07/A04: prijava i registracija", () => {
  let t;
  before(async () => (t = await startTestServer()));
  after(() => t.stop());

  const lastToken = (to) =>
    new URL(t.mails.findLast((m) => m.to === to).url).searchParams.get("token");
  const register = (body) =>
    t.request("POST", "/register", {
      body: { password: TEST_PASSWORD, ...body },
    });
  const login = (email, password = TEST_PASSWORD) =>
    t.request("POST", "/login", { body: { email, password } });

  it("+ registracija, potvrda mejla i prijava rade", async () => {
    const email = "novi@example.test";
    const reg = await register({ email, role: "vlasnik", city: "Zlatibor" });
    assert.equal(reg.status, 201);
    assert.equal((await login(email)).status, 403); // još nije potvrđen

    const token = lastToken(email);
    assert.equal(
      (await t.request("GET", `/verify-email?token=${token}`)).status,
      200
    );
    const res = await login(email);
    assert.equal(res.status, 200);
    assert.deepEqual(res.json.user.roles, ["vlasnik"]);

    const chats = await t.request("GET", "/my-chats", { user: res.json });
    assert.equal(chats.json[0].city, "Zlatibor");
  });

  it("- link za potvrdu radi samo jednom, a istekao ne radi", async () => {
    const email = "jednom@example.test";
    await register({ email });
    const token = lastToken(email);
    await t.request("GET", `/verify-email?token=${token}`);
    const again = await t.request("GET", `/verify-email?token=${token}`);
    assert.equal(again.status, 400);

    const user = await t.createUser("istekao", "turista", false);
    const old = createVerificationToken(Date.now() - 25 * 60 * 60 * 1000);
    await t.pool.query(
      "UPDATE users SET verification_token = $1 WHERE id = $2",
      [old.hash, user.id]
    );
    const res = await t.request("GET", `/verify-email?token=${old.token}`);
    assert.equal(res.status, 400);
  });

  it("- u bazi nema otvorene lozinke ni tokena", async () => {
    const email = "hes@example.test";
    await register({ email });
    const { rows } = await t.pool.query(
      "SELECT password_hash, verification_token FROM users WHERE email = $1",
      [email]
    );
    assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);
    assert.notEqual(rows[0].verification_token, lastToken(email));
  });

  it("- registracija ne može da dodeli ulogu admin", async () => {
    const res = await register({ email: "haker@example.test", role: "admin" });
    assert.equal(res.status, 400);
  });

  it("- slaba lozinka se odbija", async () => {
    for (const password of ["kratka", "1234567890", "aaaaaaaaaaaa"]) {
      const res = await register({ email: "slaba@example.test", password });
      assert.equal(res.status, 400, password);
    }
  });

  it("- odgovor ne otkriva da li email postoji", async () => {
    const user = await t.createUser("postoji");
    const taken = await register({ email: user.email });
    const fresh = await register({ email: "slobodan@example.test" });
    assert.equal(taken.status, fresh.status);
    assert.deepEqual(taken.json, fresh.json);
    assert.equal((await login(user.email)).status, 200); // lozinka nije promenjena

    const wrong = await login(user.email, "pogresna-lozinka");
    const missing = await login("nema@example.test", "pogresna-lozinka");
    assert.equal(wrong.status, 401);
    assert.deepEqual(wrong.json, missing.json);
  });

  it("- lažni, istekli i nepotpisani tokeni se odbijaju", async () => {
    const user = await t.createUser("meta", "vlasnik");
    const claims = { sub: user.id };
    const base = { issuer: "voxhub", audience: "voxhub-api" };
    const secret = t.config.jwtSecret;
    const bad = {
      "pogrešan ključ": jwt.sign(claims, "x".repeat(40), base),
      "alg none": jwt.sign(claims, "", { ...base, algorithm: "none" }),
      istekao: jwt.sign(claims, secret, { ...base, expiresIn: -10 }),
      pozivnica: jwt.sign(claims, secret, {
        ...base,
        audience: "voxhub-invite",
      }),
      besmislen: "abc",
    };
    for (const [name, token] of Object.entries(bad)) {
      const res = await t.request("GET", "/my-chats", { user: { token } });
      assert.equal(res.status, 401, name);
    }
    assert.equal((await t.request("GET", "/my-chats", { user })).status, 200);
  });

  it("- token prestaje da važi kad se nalog deaktivira", async () => {
    const user = await t.createUser("ugasen");
    await t.pool.query("UPDATE users SET is_verified = false WHERE id = $1", [
      user.id,
    ]);
    assert.equal((await t.request("GET", "/users", { user })).status, 401);
  });
});

describe("A07: ograničenje pokušaja", () => {
  let t;
  before(async () => (t = await startTestServer({ limits: { registerPerEmail: 3 } })));
  after(() => t.stop());

  it("- posle 5 pogrešnih lozinki ni tačna ne prolazi; drugi nalog radi", async () => {
    const victim = await t.createUser("zrtva");
    const other = await t.createUser("drugi");
    const login = (user, password) =>
      t.request("POST", "/login", { body: { email: user.email, password } });

    for (let i = 0; i < 5; i++) {
      assert.equal((await login(victim, "pogresna-lozinka")).status, 401);
    }
    assert.equal((await login(victim, TEST_PASSWORD)).status, 429);
    assert.equal((await login(other, TEST_PASSWORD)).status, 200);
  });

  it("+ uspešne prijave se ne broje", async () => {
    const user = await t.createUser("redovan");
    for (let i = 0; i < 7; i++) {
      const res = await t.request("POST", "/login", {
        body: { email: user.email, password: TEST_PASSWORD },
      });
      assert.equal(res.status, 200);
    }
  });

  it("- zatrpavanje jedne adrese mejlovima se prekida", async () => {
    const body = { email: "spam@example.test", password: TEST_PASSWORD };
    const statuses = [];
    for (let i = 0; i < 4; i++) {
      statuses.push((await t.request("POST", "/register", { body })).status);
    }
    assert.deepEqual(statuses, [201, 201, 201, 429]);
  });
});
