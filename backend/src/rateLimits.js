const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { audit } = require("./audit");

const MINUTE = 60 * 1000;
const ip = (req) => ipKeyGenerator(req.ip);
const email = (req) =>
  String(req.body?.email || "").trim().toLowerCase().slice(0, 254);

// Brojači su u memoriji procesa: dovoljno za jednu instancu na Render-u.
function createRateLimits(limits) {
  const create = (name, options) =>
    rateLimit({
      standardHeaders: "draft-8",
      legacyHeaders: false,
      ...options,
      handler: (req, res) => {
        audit("rate_limited", req, { limiter: name });
        res
          .status(429)
          .json({ error: "Previše pokušaja. Sačekaj pa probaj ponovo." });
      },
    });

  return {
    general: create("general", {
      windowMs: MINUTE,
      limit: limits.general,
      keyGenerator: ip,
    }),
    login: [
      create("login_ip", {
        windowMs: 15 * MINUTE,
        limit: limits.loginPerIp,
        skipSuccessfulRequests: true,
        keyGenerator: ip,
      }),
      create("login_account", {
        windowMs: 15 * MINUTE,
        limit: limits.loginPerAccount,
        skipSuccessfulRequests: true,
        keyGenerator: (req) => `${ip(req)}|${email(req)}`,
      }),
    ],
    register: [
      create("register_ip", {
        windowMs: 60 * MINUTE,
        limit: limits.registerPerIp,
        keyGenerator: ip,
      }),
      create("register_email", {
        windowMs: 60 * MINUTE,
        limit: limits.registerPerEmail,
        keyGenerator: email,
      }),
    ],
    invites: create("invites", {
      windowMs: 60 * MINUTE,
      limit: limits.invitesPerUser,
      keyGenerator: (req) => String(req.user.id),
    }),
  };
}

module.exports = { createRateLimits };
