const express = require("express");
const { audit, maskEmail } = require("../audit");
const {
  hashPassword,
  checkPassword,
  createVerificationToken,
  readVerificationToken,
} = require("../auth");
const { joinCityChat } = require("../cityChat");
const { withTransaction } = require("../db");
const { HttpError } = require("../errors");
const { parse, schemas } = require("../validation");

const page = (title, text, color = "#28a745") => `<!doctype html>
<html lang="sr"><head><meta charset="utf-8"><title>VoxHub</title></head>
<body style="font-family: Arial; text-align: center; padding: 50px;">
<h2 style="color: ${color};">${title}</h2><p>${text}</p></body></html>`;

module.exports = ({ pool, auth, limits, sendMail, config, io }) => {
  const router = express.Router();

  router.post("/register", limits.register, async (req, res) => {
    const data = parse(schemas.register, req.body);
    const passwordHash = await hashPassword(data.password);
    const { token, hash } = createVerificationToken();

    const created = await withTransaction(pool, async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        data.email,
      ]);
      const { rows } = await client.query(
        "SELECT id, is_verified FROM users WHERE lower(email) = $1",
        [data.email]
      );
      if (rows.some((u) => u.is_verified)) return false;

      const values = [
        passwordHash,
        data.name || data.email.split("@")[0],
        data.role,
        data.phone || null,
        data.city || null,
        hash,
      ];
      let userId = rows[0]?.id;
      if (userId) {
        // Nepotvrđen nalog: nova prijava zamenjuje staru i poništava stari link.
        await client.query(
          `UPDATE users SET password_hash = $1, name = $2, role = $3, phone = $4,
             city = $5, verification_token = $6 WHERE id = $7`,
          [...values, userId]
        );
        await client.query("DELETE FROM user_roles WHERE user_id = $1", [userId]);
      } else {
        const inserted = await client.query(
          `INSERT INTO users (password_hash, name, role, phone, city,
             verification_token, email, is_verified)
           VALUES ($1, $2, $3, $4, $5, $6, $7, false) RETURNING id`,
          [...values, data.email]
        );
        userId = inserted.rows[0].id;
      }
      await client.query(
        "INSERT INTO user_roles (user_id, role) VALUES ($1, $2)",
        [userId, data.role]
      );
      return true;
    });

    try {
      if (created) {
        await sendMail(data.email, "verification", {
          url: `${config.baseUrl}/verify-email?token=${token}`,
        });
      } else {
        await sendMail(data.email, "alreadyRegistered");
      }
    } catch (err) {
      console.error("Greška pri slanju mejla:", err.message);
    }

    audit("register", req, { email: maskEmail(data.email), created });
    // Isti odgovor u oba slučaja, da se ne otkriva koji email ima nalog.
    res.status(201).json({
      message: "Proveri email da završiš registraciju.",
    });
  });

  router.get("/verify-email", async (req, res) => {
    const hash = readVerificationToken(String(req.query.token || ""));
    const { rows } = hash
      ? await pool.query(
          `UPDATE users SET is_verified = true, verification_token = null
           WHERE verification_token = $1 RETURNING id, city`,
          [hash]
        )
      : { rows: [] };

    const user = rows[0];
    if (!user) {
      return res
        .status(400)
        .send(
          page(
            "Link nije važeći",
            "Link je istekao ili je već iskorišćen. Registruj se ponovo da dobiješ novi.",
            "#dc3545"
          )
        );
    }

    if (user.city) {
      // Nalog je potvrđen i ako dodavanje u chat ne uspe.
      await withTransaction(pool, (client) =>
        joinCityChat(client, user.city, user.id)
      ).catch((err) => console.error("Greška pri dodavanju u chat:", err.message));
    }
    audit("email_verified", req, { userId: user.id });
    res.send(
      page("Nalog je uspešno verifikovan!", "Sada možeš da se uloguješ u VoxHub.")
    );
  });

  router.post("/login", limits.login, async (req, res) => {
    const { email, password } = parse(schemas.login, req.body);
    const { rows } = await pool.query(
      `SELECT id, password_hash, is_verified FROM users
       WHERE lower(email) = $1 ORDER BY is_verified DESC LIMIT 1`,
      [email]
    );
    const found = rows[0];

    if (!(await checkPassword(password, found?.password_hash))) {
      audit("login_failed", req, { email: maskEmail(email) });
      throw new HttpError(401, "Pogrešan email ili lozinka");
    }
    // Ovo vidi samo onaj ko zna lozinku.
    if (!found.is_verified) {
      throw new HttpError(403, "Nalog nije verifikovan. Proveri email.");
    }

    const user = await auth.loadUser(found.id);
    audit("login_ok", req, { userId: user.id });
    res.json({ token: auth.signSession(user), user });
  });

  // Menja se samo grad prijavljenog korisnika.
  router.post("/update-city", auth.requireAuth, async (req, res) => {
    const { city } = parse(schemas.updateCity, req.body);
    await withTransaction(pool, async (client) => {
      await client.query("UPDATE users SET city = $1 WHERE id = $2", [
        city || null,
        req.user.id,
      ]);
      if (city) await joinCityChat(client, city, req.user.id);
    });
    res.json({ message: "Grad ažuriran", user: { ...req.user, city } });
  });

  // Pozivnica radniku: potpisan link umesto pogodljivih parametara.
  router.get("/accept-access", (req, res) => {
    const token = String(req.query.token || "");
    if (!auth.readInvite(token)) {
      return res
        .status(400)
        .send(page("Pozivnica nije važeća", "Zatraži novu od vlasnika.", "#dc3545"));
    }
    // GET samo prikazuje stranicu, jer programi za mejl sami otvaraju linkove.
    // Token je prošao proveru potpisa, pa sadrži samo znakove A-Z a-z 0-9 - _ .
    res.send(
      page(
        "Pristup apartmanu",
        `<form method="post" action="/accept-access">
           <input type="hidden" name="token" value="${token}">
           <button style="padding:12px 24px;">Prihvati pristup</button>
         </form>`
      )
    );
  });

  router.post(
    "/accept-access",
    express.urlencoded({ extended: false, limit: "5kb" }),
    async (req, res) => {
      const invite = auth.readInvite(String(req.body?.token || ""));
      if (!invite) {
        return res
          .status(400)
          .send(page("Pozivnica nije važeća", "Zatraži novu od vlasnika.", "#dc3545"));
      }
      const { rows } = await pool.query(
        "SELECT id FROM users WHERE lower(email) = $1 AND is_verified LIMIT 1",
        [invite.email]
      );
      if (!rows[0]) {
        return res
          .status(404)
          .send(
            page(
              "Nemaš VoxHub nalog",
              "Registruj se sa ovom email adresom, pa ponovo otvori link.",
              "#dc3545"
            )
          );
      }
      const userId = rows[0].id;
      await pool.query(
        `INSERT INTO apartment_access (apartment_id, user_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [invite.apartmentId, userId]
      );
      audit("access_granted", req, { userId, apartmentId: invite.apartmentId });
      io
        .to(`user-${userId}`)
        .emit("apartment-access-granted", {
          apartmentId: invite.apartmentId,
          userId,
        });
      res.send(
        page("Pristup je prihvaćen!", "Možeš zatvoriti ovu stranicu.")
      );
    }
  );

  return router;
};
