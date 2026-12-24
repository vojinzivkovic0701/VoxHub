const crypto = require("crypto");
const http = require("http");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet").default || require("helmet");
const { createAuth } = require("./auth");
const { errorHandler, notFound } = require("./errors");
const { createRateLimits } = require("./rateLimits");
const { createSockets } = require("./sockets");

// Baza i slanje mejlova dolaze spolja, pa testovi koriste svoje.
function createApp({ pool, sendMail, config }) {
  const app = express();
  const server = http.createServer(app);
  const auth = createAuth({ pool, config });
  const limits = createRateLimits(config.limits);
  const io = createSockets(server, { pool, auth, config });

  app.set("trust proxy", config.trustProxy);
  app.use((req, res, next) => {
    req.id = crypto.randomUUID();
    res.set("X-Request-Id", req.id);
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, maxAge: 600 }));
  app.use(limits.general);
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => res.send("VoxHub Backend radi!"));

  const context = { pool, sendMail, config, auth, limits, io };
  app.use(require("./routes/account")(context));
  app.use(require("./routes/apartments")(context));
  app.use(require("./routes/chats")(context));
  app.use(require("./routes/tickets")(context));

  app.use(notFound);
  app.use(errorHandler);

  return { app, server, io, auth };
}

module.exports = { createApp };
