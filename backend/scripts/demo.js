// Backend bez Supabase baze i bez pravih mejlova, za probu na svom računaru.
// Baza je u memoriji i nestaje kad se proces ugasi; mejlovi se ispisuju ovde.
const crypto = require("node:crypto");
const { startDatabase } = require("../test/helpers");
const { createApp } = require("../src/app");
const { loadConfig } = require("../src/config");

(async () => {
  const port = Number(process.env.PORT) || 5000;
  const { pool } = await startDatabase();
  const config = loadConfig({
    DATABASE_URL: "postgresql://demo@127.0.0.1/demo",
    JWT_SECRET: crypto.randomBytes(48).toString("hex"),
    EMAIL_USER: "demo@example.test",
    EMAIL_PASS: "demo",
    APP_BASE_URL: `http://localhost:${port}`,
    ADMIN_EMAILS: process.env.ADMIN_EMAILS,
  });
  const sendMail = async (to, template, data) =>
    console.log(`\nMEJL za ${to} (${template})\n${data?.url || ""}\n`);

  const { server } = createApp({ pool, sendMail, config });
  server.listen(port, "127.0.0.1", () =>
    console.log(`Demo server: http://localhost:${port}`)
  );
})();
