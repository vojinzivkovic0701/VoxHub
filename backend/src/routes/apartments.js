const express = require("express");
const { audit } = require("../audit");
const { hasRole, sameId } = require("../auth");
const { cleanupCityChat, joinCityChat } = require("../cityChat");
const { withTransaction } = require("../db");
const { HttpError } = require("../errors");
const { calculateTotal } = require("../pricing");
const { parse, schemas } = require("../validation");

// Zaključava red i proverava da li je korisnik vlasnik (A01).
async function lockOwnedApartment(client, id, user) {
  const { rows } = await client.query(
    "SELECT * FROM apartments WHERE id = $1 FOR UPDATE",
    [id]
  );
  if (!rows[0]) throw new HttpError(404, "Nekretnina nije pronađena");
  if (!sameId(rows[0].owner_id, user.id) && !hasRole(user)) {
    throw new HttpError(403, "Nisi vlasnik ove nekretnine");
  }
  return rows[0];
}

async function insertImages(client, apartmentId, images) {
  for (const imageUrl of images) {
    await client.query(
      "INSERT INTO apartment_images (apartment_id, image_url) VALUES ($1, $2)",
      [apartmentId, imageUrl]
    );
  }
}

module.exports = ({ pool, auth, limits, sendMail, config, io }) => {
  const router = express.Router();
  const { requireAuth, requireRole } = auth;

  router.get("/apartments", requireAuth, async (req, res) => {
    const { owner_id } = parse(schemas.apartmentList, req.query);
    const { rows } = await pool.query(
      `SELECT a.*,
              COALESCE(
                json_agg(json_build_object('id', ai.id, 'image_url', ai.image_url))
                  FILTER (WHERE ai.id IS NOT NULL), '[]'
              ) AS images
       FROM apartments a
       LEFT JOIN apartment_images ai ON a.id = ai.apartment_id
       ${owner_id ? "WHERE a.owner_id = $1" : ""}
       GROUP BY a.id ORDER BY a.created_at DESC`,
      owner_id ? [owner_id] : []
    );
    res.json(rows);
  });

  router.post(
    "/apartments",
    requireAuth,
    requireRole("vlasnik"),
    async (req, res) => {
      const data = parse(schemas.createApartment, req.body);
      const images = data.images || [];

      const apartment = await withTransaction(pool, async (client) => {
        const { rows } = await client.query(
          `INSERT INTO apartments
             (owner_id, name, city, address, description, price_per_night, lat, lng,
              owner_name, owner_email, owner_phone, for_sale, max_guests, amenities, type)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           RETURNING *`,
          [
            req.user.id, // vlasnik je uvek prijavljeni korisnik
            data.name,
            data.city,
            data.address || null,
            data.description || null,
            data.price_per_night || null,
            data.lat ?? null,
            data.lng ?? null,
            data.ownerName || null,
            data.ownerEmail || null,
            data.ownerPhone || null,
            data.forSale,
            data.max_guests || data.maxGuests || 1,
            data.amenities || [],
            data.type || "Apartman",
          ]
        );
        await insertImages(client, rows[0].id, images);
        await joinCityChat(client, data.city, req.user.id);
        return rows[0];
      });

      audit("apartment_created", req, { apartmentId: apartment.id });
      io.emit("apartment-created", { ...apartment, images });
      res.status(201).json({ ...apartment, images });
    }
  );

  router.put("/apartments/:id", requireAuth, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);
    const data = parse(schemas.updateApartment, req.body);

    const apartment = await withTransaction(pool, async (client) => {
      await lockOwnedApartment(client, id, req.user);
      const { rows } = await client.query(
        `UPDATE apartments SET
           name = COALESCE($1, name),
           city = COALESCE($2, city),
           address = COALESCE($3, address),
           description = COALESCE($4, description),
           owner_name = COALESCE($5, owner_name),
           owner_email = COALESCE($6, owner_email),
           owner_phone = COALESCE($7, owner_phone),
           max_guests = COALESCE($8, max_guests),
           amenities = $9::text[],
           price_per_night = COALESCE($10, price_per_night)
         WHERE id = $11
         RETURNING *`,
        [
          data.name,
          data.city,
          data.address,
          data.description,
          data.owner_name,
          data.owner_email,
          data.owner_phone,
          data.max_guests,
          data.amenities || [],
          data.price_per_night,
          id,
        ]
      );
      if (data.images) {
        await client.query(
          "DELETE FROM apartment_images WHERE apartment_id = $1",
          [id]
        );
        await insertImages(client, id, data.images);
      }
      return rows[0];
    });

    audit("apartment_updated", req, { apartmentId: id });
    res.json({ ...apartment, images: data.images || [] });
  });

  router.patch("/apartments/:id", requireAuth, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);
    const { price_rules } = parse(schemas.updatePrices, req.body);

    const apartment = await withTransaction(pool, async (client) => {
      await lockOwnedApartment(client, id, req.user);
      const { rows } = await client.query(
        "UPDATE apartments SET price_rules = $1 WHERE id = $2 RETURNING *",
        [price_rules, id]
      );
      return rows[0];
    });

    audit("prices_updated", req, { apartmentId: id });
    res.json(apartment);
  });

  router.delete("/apartments/:id", requireAuth, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);

    const apartment = await withTransaction(pool, async (client) => {
      const found = await lockOwnedApartment(client, id, req.user);
      await client.query(
        "DELETE FROM apartment_images WHERE apartment_id = $1",
        [id]
      );
      await client.query(
        "DELETE FROM apartment_access WHERE apartment_id = $1",
        [id]
      );
      await client.query("DELETE FROM apartments WHERE id = $1", [id]);
      return found;
    });

    audit("apartment_deleted", req, { apartmentId: id });
    await cleanupCityChat(pool, apartment.city).catch((err) =>
      console.error("Greška pri čišćenju chata:", err.message)
    );
    io.emit("apartment-deleted", { id: apartment.id });
    res.json({ message: "Nekretnina uspešno obrisana" });
  });

  // Samo vlasnik šalje pozivnicu, a ime apartmana dolazi iz baze.
  router.post(
    "/send-access-email",
    requireAuth,
    limits.invites,
    async (req, res) => {
      const { workerEmail, apartmentId } = parse(
        schemas.accessInvite,
        req.body
      );
      const apartment = await withTransaction(pool, (client) =>
        lockOwnedApartment(client, apartmentId, req.user)
      );
      const token = auth.signInvite({
        apartmentId: String(apartment.id),
        email: workerEmail,
      });
      await sendMail(workerEmail, "accessInvite", {
        url: `${config.baseUrl}/accept-access?token=${token}`,
        apartmentName: apartment.name,
        ownerName: req.user.name,
      });
      audit("access_invited", req, { apartmentId });
      res.json({ message: "Mejl poslat" });
    }
  );

  // Vlasnik upisuje gosta. Cenu i status određuje server.
  router.post("/bookings", requireAuth, async (req, res) => {
    const data = parse(schemas.createBooking, req.body);

    const booking = await withTransaction(pool, async (client) => {
      // Zaključan apartman: dva zahteva ne mogu da zauzmu isti termin.
      const apartment = await lockOwnedApartment(
        client,
        data.apartment_id,
        req.user
      );
      if (apartment.for_sale) {
        throw new HttpError(400, "Nekretnina je na prodaju");
      }
      const overlap = await client.query(
        `SELECT 1 FROM bookings
         WHERE apartment_id = $1 AND status = 'confirmed'
           AND start_date < $3 AND end_date > $2
         LIMIT 1`,
        [data.apartment_id, data.start_date, data.end_date]
      );
      if (overlap.rowCount > 0) {
        throw new HttpError(409, "Termin je već zauzet");
      }
      const { rows } = await client.query(
        `INSERT INTO bookings
           (apartment_id, start_date, end_date, status, total_price,
            guest_name, guest_phone, guests_count)
         VALUES ($1, $2, $3, 'confirmed', $4, $5, $6, $7)
         RETURNING *`,
        [
          data.apartment_id,
          data.start_date,
          data.end_date,
          calculateTotal(apartment, data.start_date, data.end_date),
          data.guest_name || null,
          data.guest_phone || null,
          data.guests_count,
        ]
      );
      return rows[0];
    });

    audit("booking_created", req, {
      bookingId: booking.id,
      apartmentId: data.apartment_id,
    });
    res.status(201).json(booking);
  });

  return router;
};
