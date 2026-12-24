const { Server } = require("socket.io");
const { parse, schemas } = require("./validation");

const chatRoom = (chatId) => `chat-${chatId}`;
const userRoom = (userId) => `user-${userId}`;

function createSockets(server, { pool, auth, config }) {
  const io = new Server(server, {
    cors: { origin: config.corsOrigins },
    maxHttpBufferSize: 10_000,
  });

  // Bez važećeg tokena nema ni konekcije.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const session =
        typeof token === "string" && (await auth.authenticate(token));
      if (!session) return next(new Error("unauthorized"));
      socket.data.user = session.user;
      socket.data.expiresAt = session.expiresAt;
      next();
    } catch (err) {
      console.error("Greška pri prijavi socketa:", err.message);
      next(new Error("server_error"));
    }
  });

  io.on("connection", (socket) => {
    const { user, expiresAt } = socket.data;
    // Lična soba se određuje iz tokena, klijent ne bira čija je.
    socket.join(userRoom(user.id));

    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, expiresAt - Date.now())
    );
    socket.on("disconnect", () => clearTimeout(timer));

    socket.on("join-chat", async (chatId, reply) => {
      const done = typeof reply === "function" ? reply : () => {};
      try {
        const { id } = parse(schemas.idParam, { id: chatId });
        const { rowCount } = await pool.query(
          "SELECT 1 FROM chat_members WHERE chat_id = $1 AND user_id = $2",
          [id, user.id]
        );
        if (rowCount === 0) return done({ ok: false });
        socket.join(chatRoom(id));
        done({ ok: true });
      } catch {
        done({ ok: false });
      }
    });
    // Poruke se šalju samo kroz REST rutu, gde se pošiljalac proverava.
  });

  return io;
}

module.exports = { createSockets, chatRoom, userRoom };
