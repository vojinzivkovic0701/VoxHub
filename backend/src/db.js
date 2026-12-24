const { Pool } = require("pg");

function createPool(config) {
  const host = new URL(config.databaseUrl).hostname;
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(host);

  let ssl = false;
  if (!isLocal) {
    if (config.dbSslCa) {
      ssl = { ca: config.dbSslCa, rejectUnauthorized: true };
    } else {
      // Veza je šifrovana, ali se identitet servera ne proverava.
      console.warn(
        "UPOZORENJE: DB_SSL_CA nije podešen, sertifikat baze se ne proverava."
      );
      ssl = { rejectUnauthorized: false };
    }
  }

  const pool = new Pool({ connectionString: config.databaseUrl, ssl });
  pool.on("error", (err) => console.error("Greška veze sa bazom:", err.message));
  return pool;
}

// Sve ili ništa: greška u sredini ne ostavlja poluupisane podatke (A10).
async function withTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { createPool, withTransaction };
