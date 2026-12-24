const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { HttpError } = require("./errors");

const BCRYPT_ROUNDS = 12;
const ISSUER = "voxhub";
// Različita publika: pozivnica ne može da posluži kao prijava i obrnuto.
const API_AUDIENCE = "voxhub-api";
const INVITE_AUDIENCE = "voxhub-invite";
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

const sha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

// Kad nalog ne postoji, ipak poredimo sa lažnim hešom. Tako se po vremenu
// odgovora ne vidi da li je email registrovan.
const dummyHash = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 10);
const checkPassword = (password, hash) =>
  bcrypt.compare(password, hash || dummyHash).then((ok) => ok && Boolean(hash));

// U mejl ide token, a u bazu samo njegov heš. Rok je deo tokena, pa je i on
// zaštićen hešom i nije potrebna nova kolona.
function createVerificationToken(now = Date.now()) {
  const token = `${now + VERIFICATION_TTL_MS}.${crypto.randomBytes(32).toString("hex")}`;
  return { token, hash: sha256(token) };
}

function readVerificationToken(token, now = Date.now()) {
  const match = /^(\d{13})\.[0-9a-f]{64}$/.exec(token || "");
  if (!match || Number(match[1]) < now) return null;
  return sha256(token);
}

function createAuth({ pool, config }) {
  const sign = (payload, audience, expiresIn) =>
    jwt.sign(payload, config.jwtSecret, {
      algorithm: "HS256",
      issuer: ISSUER,
      audience,
      expiresIn,
    });

  const verify = (token, audience) =>
    jwt.verify(token, config.jwtSecret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience,
    });

  // Uloge se uvek čitaju iz baze, nikad iz tokena ili zahteva.
  async function loadUser(id) {
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.name, u.role, u.is_verified,
              ARRAY(SELECT r.role::text FROM user_roles r WHERE r.user_id = u.id) AS extra_roles
       FROM users u WHERE u.id = $1`,
      [id]
    );
    const row = rows[0];
    if (!row || !row.is_verified) return null;

    const roles = new Set(
      [row.role, ...row.extra_roles].filter(Boolean).map((r) => r.toLowerCase())
    );
    if (config.adminEmails.includes(row.email.toLowerCase())) {
      roles.add("admin");
    }
    return { id: row.id, email: row.email, name: row.name, roles: [...roles] };
  }

  async function authenticate(token) {
    let payload;
    try {
      payload = verify(token, API_AUDIENCE);
    } catch {
      return null;
    }
    const user = await loadUser(payload.sub);
    return user && { user, expiresAt: payload.exp * 1000 };
  }

  async function requireAuth(req, res, next) {
    const match = /^Bearer (\S+)$/.exec(req.get("authorization") || "");
    const session = match && (await authenticate(match[1]));
    if (!session) throw new HttpError(401, "Prijavi se ponovo");
    req.user = session.user;
    next();
  }

  const requireRole =
    (...allowed) =>
    (req, res, next) => {
      if (!hasRole(req.user, ...allowed)) {
        throw new HttpError(403, "Nemaš dozvolu za ovu akciju");
      }
      next();
    };

  return {
    loadUser,
    authenticate,
    requireAuth,
    requireRole,
    signSession: (user) =>
      sign({ sub: String(user.id) }, API_AUDIENCE, config.jwtExpiresIn),
    signInvite: (invite) => sign(invite, INVITE_AUDIENCE, "7d"),
    readInvite: (token) => {
      try {
        return verify(token, INVITE_AUDIENCE);
      } catch {
        return null;
      }
    },
  };
}

const hasRole = (user, ...allowed) =>
  user.roles.some((role) => role === "admin" || allowed.includes(role));

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

module.exports = {
  createAuth,
  hasRole,
  sameId,
  hashPassword,
  checkPassword,
  createVerificationToken,
  readVerificationToken,
};
