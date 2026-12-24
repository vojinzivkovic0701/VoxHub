const { withTransaction } = require("./db");

// Dodaje korisnika u grupni chat grada; pravi chat ako ne postoji.
async function joinCityChat(client, city, userId) {
  // Zaključavanje po gradu sprečava dva ista chata pri istovremenim zahtevima.
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [city]);

  const existing = await client.query(
    `SELECT id FROM chats WHERE type = 'group' AND city = $1 LIMIT 1`,
    [city]
  );
  const chatId =
    existing.rows[0]?.id ??
    (
      await client.query(
        `INSERT INTO chats (name, type, city) VALUES ($1, 'group', $2) RETURNING id`,
        [`Chat ${city}`, city]
      )
    ).rows[0].id;

  await client.query(
    `INSERT INTO chat_members (chat_id, user_id, status)
     VALUES ($1, $2, 'accepted')
     ON CONFLICT (chat_id, user_id) DO NOTHING`,
    [chatId, userId]
  );
}

async function deleteChat(client, chatId) {
  await client.query("DELETE FROM messages WHERE chat_id = $1", [chatId]);
  await client.query("DELETE FROM chat_members WHERE chat_id = $1", [chatId]);
  await client.query("DELETE FROM chats WHERE id = $1", [chatId]);
}

// Briše chat grada kad u gradu više nema ni korisnika ni nekretnina.
async function cleanupCityChat(pool, city) {
  if (!city) return;
  await withTransaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [city]);
    const { rows } = await client.query(
      `SELECT c.id FROM chats c
       WHERE c.type = 'group' AND c.city = $1
         AND NOT EXISTS (SELECT 1 FROM users WHERE city = $1)
         AND NOT EXISTS (SELECT 1 FROM apartments WHERE city = $1)
       LIMIT 1`,
      [city]
    );
    if (rows[0]) await deleteChat(client, rows[0].id);
  });
}

module.exports = { joinCityChat, deleteChat, cleanupCityChat };
