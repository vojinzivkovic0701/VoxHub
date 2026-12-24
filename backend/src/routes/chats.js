const express = require("express");
const { audit } = require("../audit");
const { sameId } = require("../auth");
const { deleteChat } = require("../cityChat");
const { withTransaction } = require("../db");
const { HttpError } = require("../errors");
const { chatRoom, userRoom } = require("../sockets");
const { parse, schemas } = require("../validation");

// Nečlan dobija 404, da ne sazna ni da chat postoji (A01).
async function requireMember(client, chatId, userId) {
  const { rows } = await client.query(
    `SELECT c.type, cm.status
     FROM chats c JOIN chat_members cm ON cm.chat_id = c.id
     WHERE c.id = $1 AND cm.user_id = $2`,
    [chatId, userId]
  );
  if (!rows[0]) throw new HttpError(404, "Chat nije pronađen");
  return rows[0];
}

const getMembers = async (client, chatId) =>
  (
    await client.query(
      `SELECT cm.user_id, cm.status, u.name
       FROM chat_members cm JOIN users u ON u.id = cm.user_id
       WHERE cm.chat_id = $1`,
      [chatId]
    )
  ).rows;

const otherNames = (members, userId) =>
  members
    .filter((m) => !sameId(m.user_id, userId))
    .map((m) => m.name)
    .join(", ");

module.exports = ({ pool, auth, io }) => {
  const router = express.Router();
  const { requireAuth } = auth;
  const chatId = (req) => parse(schemas.idParam, req.params).id;

  // Zajedničko za izlazak i odbijanje chata
  async function removeMember(id, userId, check) {
    const { members, deleted } = await withTransaction(pool, async (client) => {
      check(await requireMember(client, id, userId));
      await client.query(
        "DELETE FROM chat_members WHERE chat_id = $1 AND user_id = $2",
        [id, userId]
      );
      const remaining = await getMembers(client, id);
      if (remaining.length <= 1) await deleteChat(client, id);
      return { members: remaining, deleted: remaining.length <= 1 };
    });

    io.in(userRoom(userId)).socketsLeave(chatRoom(id));
    io.to(userRoom(userId)).emit("chat-deleted", { id });
    for (const m of members) {
      const room = io.to(userRoom(m.user_id));
      if (deleted) room.emit("chat-deleted", { id });
      else {
        room.emit("chat-updated", {
          id,
          display_name: otherNames(members, m.user_id) || "Privatni grupni chat",
        });
      }
    }
  }

  router.get("/my-chats", requireAuth, async (req, res) => {
    const { rows } = await pool.query(
      `SELECT
         c.id, c.name, c.type, c.city, c.created_at, cm.status,
         (SELECT text FROM messages WHERE chat_id = c.id
          ORDER BY created_at DESC LIMIT 1) AS last_message,
         (SELECT created_at FROM messages WHERE chat_id = c.id
          ORDER BY created_at DESC LIMIT 1) AS last_message_at,
         (SELECT COUNT(*)::int FROM messages m
          WHERE m.chat_id = c.id AND m.sender_id != $1
            AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)
         ) AS unread_count,
         CASE WHEN c.type = 'private' THEN (
           SELECT STRING_AGG(u.name, ', ')
           FROM chat_members cm2 JOIN users u ON u.id = cm2.user_id
           WHERE cm2.chat_id = c.id AND cm2.user_id != $1
         ) ELSE c.name END AS display_name
       FROM chats c
       JOIN chat_members cm ON cm.chat_id = c.id
       WHERE cm.user_id = $1
       ORDER BY last_message_at DESC NULLS LAST, c.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  });

  router.get("/group-chats", requireAuth, async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, name, city FROM chats WHERE type = 'group' ORDER BY name`
    );
    res.json(rows);
  });

  // Email adrese se ne šalju: za izbor sagovornika dovoljno je ime.
  router.get("/users", requireAuth, async (req, res) => {
    const { rows } = await pool.query(
      "SELECT id, name FROM users WHERE is_verified ORDER BY name"
    );
    res.json(rows);
  });

  router.post("/chats", requireAuth, async (req, res) => {
    const data = parse(schemas.createChat, req.body);
    const others = [
      ...new Set([...data.members, data.otherUserId].filter(Boolean)),
    ].filter((m) => !sameId(m, req.user.id));
    if (others.length === 0) {
      throw new HttpError(400, "Izaberi bar jednog sagovornika");
    }
    const chatName = data.isGroup ? "Privatni grupni chat" : "Privatni chat";

    const { chat, members } = await withTransaction(pool, async (client) => {
      const existing = await client.query(
        "SELECT id FROM users WHERE id = ANY($1) AND is_verified",
        [others]
      );
      if (existing.rowCount !== others.length) {
        throw new HttpError(400, "Korisnik ne postoji");
      }
      const { rows } = await client.query(
        `INSERT INTO chats (name, type) VALUES ($1, 'private') RETURNING *`,
        [chatName]
      );
      const add = (userId, status) =>
        client.query(
          "INSERT INTO chat_members (chat_id, user_id, status) VALUES ($1, $2, $3)",
          [rows[0].id, userId, status]
        );
      await add(req.user.id, "accepted");
      for (const userId of others) await add(userId, "pending");
      return { chat: rows[0], members: await getMembers(client, rows[0].id) };
    });

    for (const m of members) {
      io.to(userRoom(m.user_id)).emit("chat-created", {
        ...chat,
        display_name: otherNames(members, m.user_id) || chatName,
        status: m.status,
        last_message: null,
        unread_count: 0,
      });
    }
    res.json({ id: chat.id });
  });

  router.get("/chats/:id/messages", requireAuth, async (req, res) => {
    const id = chatId(req);
    await requireMember(pool, id, req.user.id);
    const { rows } = await pool.query(
      `SELECT m.id, m.text, m.created_at, m.sender_id, u.name AS sender_name
       FROM messages m JOIN users u ON u.id = m.sender_id
       WHERE m.chat_id = $1 ORDER BY m.created_at ASC`,
      [id]
    );
    res.json(rows);
  });

  router.post("/chats/:id/messages", requireAuth, async (req, res) => {
    const id = chatId(req);
    const { text } = parse(schemas.message, req.body);
    const member = await requireMember(pool, id, req.user.id);
    if (member.status !== "accepted") {
      throw new HttpError(403, "Prvo prihvati chat");
    }

    const { rows } = await pool.query(
      `INSERT INTO messages (chat_id, sender_id, text)
       VALUES ($1, $2, $3) RETURNING *`,
      [id, req.user.id, text]
    );
    const message = rows[0];
    io.to(chatRoom(id)).emit("new-message", message);

    const unread = await pool.query(
      `SELECT cm.user_id, cm.status,
              (SELECT COUNT(*)::int FROM messages m
               WHERE m.chat_id = cm.chat_id AND m.sender_id != cm.user_id
                 AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)
              ) AS count
       FROM chat_members cm WHERE cm.chat_id = $1`,
      [id]
    );
    for (const m of unread.rows) {
      io.to(userRoom(m.user_id)).emit("chat-updated", {
        id,
        last_message: text,
        last_message_at: message.created_at,
        unread_count: sameId(m.user_id, req.user.id) ? 0 : m.count,
        status: m.status,
      });
    }
    res.json(message);
  });

  router.post("/chats/:id/read", requireAuth, async (req, res) => {
    await pool.query(
      `UPDATE chat_members SET last_read_at = NOW()
       WHERE chat_id = $1 AND user_id = $2`,
      [chatId(req), req.user.id]
    );
    res.json({ success: true });
  });

  router.post("/chats/:id/accept", requireAuth, async (req, res) => {
    const id = chatId(req);
    await requireMember(pool, id, req.user.id);
    await pool.query(
      `UPDATE chat_members SET status = 'accepted'
       WHERE chat_id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    const members = await getMembers(pool, id);
    for (const m of members) {
      io.to(userRoom(m.user_id)).emit("chat-updated", {
        id,
        display_name: otherNames(members, m.user_id) || "Privatni grupni chat",
        ...(sameId(m.user_id, req.user.id) ? { status: "accepted" } : {}),
      });
    }
    res.json({ success: true });
  });

  router.post("/chats/:id/decline", requireAuth, async (req, res) => {
    await removeMember(chatId(req), req.user.id, (member) => {
      if (member.type !== "private") {
        throw new HttpError(400, "Samo privatni chat može da se odbije");
      }
    });
    res.json({ success: true });
  });

  router.post("/chats/:id/leave", requireAuth, async (req, res) => {
    await removeMember(chatId(req), req.user.id, () => {});
    res.json({ success: true });
  });

  // Bez poziva se ulazi samo u gradske chatove, nikad u privatne.
  router.post("/chats/:id/join", requireAuth, async (req, res) => {
    const id = chatId(req);
    const { rows } = await pool.query("SELECT type FROM chats WHERE id = $1", [
      id,
    ]);
    if (rows[0]?.type !== "group") {
      if (rows[0]) audit("access_denied", req, { reason: "privatni chat" });
      throw new HttpError(404, "Chat nije pronađen");
    }
    await pool.query(
      `INSERT INTO chat_members (chat_id, user_id, status)
       VALUES ($1, $2, 'accepted')
       ON CONFLICT (chat_id, user_id) DO NOTHING`,
      [id, req.user.id]
    );
    res.json({ success: true });
  });

  router.delete("/chats/:id", requireAuth, async (req, res) => {
    const id = chatId(req);
    const members = await withTransaction(pool, async (client) => {
      const chat = await requireMember(client, id, req.user.id);
      if (chat.type !== "private") {
        throw new HttpError(400, "Samo privatni chatovi se mogu obrisati");
      }
      const all = await getMembers(client, id);
      await deleteChat(client, id);
      return all;
    });
    audit("chat_deleted", req, { chatId: id });
    for (const m of members) {
      io.to(userRoom(m.user_id)).emit("chat-deleted", { id });
    }
    io.socketsLeave(chatRoom(id));
    res.json({ success: true });
  });

  router.patch("/messages/:id", requireAuth, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);
    const { text } = parse(schemas.message, req.body);
    const { rows } = await pool.query(
      `UPDATE messages SET text = $1
       WHERE id = $2 AND sender_id = $3 RETURNING *`,
      [text, id, req.user.id]
    );
    if (!rows[0]) throw new HttpError(404, "Poruka nije pronađena");
    io.to(chatRoom(rows[0].chat_id)).emit("message-updated", rows[0]);
    res.json(rows[0]);
  });

  router.delete("/messages/:id", requireAuth, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);
    const { rows } = await pool.query(
      "DELETE FROM messages WHERE id = $1 AND sender_id = $2 RETURNING chat_id",
      [id, req.user.id]
    );
    if (!rows[0]) throw new HttpError(404, "Poruka nije pronađena");
    const { chat_id } = rows[0];
    io.to(chatRoom(chat_id)).emit("message-deleted", { id, chatId: chat_id });
    res.json({ success: true });
  });

  return router;
};
