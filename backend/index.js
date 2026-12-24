require("dotenv").config();
const { createApp } = require("./src/app");
const { loadConfig } = require("./src/config");
const { createPool } = require("./src/db");
const { createMailer } = require("./src/mailer");

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config);
const { server } = createApp({ pool, config, sendMail: createMailer(config) });

async function deleteOldMessages() {
  try {
    const result = await pool.query(
      `DELETE FROM messages WHERE created_at < NOW() - INTERVAL '7 days'`
    );
    console.log(`Obrisano ${result.rowCount} starih poruka`);
  } catch (err) {
    console.error("Greška pri brisanju starih poruka:", err.message);
  }
}

deleteOldMessages();
setInterval(deleteOldMessages, 6 * 60 * 60 * 1000);

server.listen(config.port, () => {
  console.log(`Server radi na portu ${config.port}`);
});
