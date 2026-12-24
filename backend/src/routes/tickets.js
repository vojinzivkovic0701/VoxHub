const express = require("express");
const { audit } = require("../audit");
const { hasRole, sameId } = require("../auth");
const { HttpError } = require("../errors");
const { parse, schemas } = require("../validation");

module.exports = ({ pool, auth }) => {
  const router = express.Router();
  // Turisti u aplikaciji nemaju tikete, pa ih ne vide ni kroz API.
  const access = [auth.requireAuth, auth.requireRole("vlasnik", "radnik")];

  router.get("/tickets", access, async (req, res) => {
    const { rows } = await pool.query(
      `SELECT t.*, u.name AS created_by_name
       FROM tickets t LEFT JOIN users u ON u.id = t.user_id
       ORDER BY t.created_at DESC`
    );
    res.json(rows);
  });

  router.post("/tickets", access, async (req, res) => {
    const data = parse(schemas.createTicket, req.body);
    const { rows } = await pool.query(
      `INSERT INTO tickets (user_id, title, description, apartment, location, status)
       VALUES ($1, $2, $3, $4, $5, 'otvoren') RETURNING *`,
      [
        req.user.id,
        data.title,
        data.description || null,
        data.apartment || null,
        data.location || null,
      ]
    );
    res.status(201).json(rows[0]);
  });

  router.delete("/tickets/:id", access, async (req, res) => {
    const { id } = parse(schemas.idParam, req.params);
    const { rows } = await pool.query(
      "SELECT user_id FROM tickets WHERE id = $1",
      [id]
    );
    if (!rows[0]) throw new HttpError(404, "Tiket nije pronađen");
    if (!sameId(rows[0].user_id, req.user.id) && !hasRole(req.user)) {
      throw new HttpError(403, "Možeš obrisati samo svoj tiket");
    }
    await pool.query("DELETE FROM tickets WHERE id = $1", [id]);
    audit("ticket_deleted", req, { ticketId: id });
    res.json({ success: true });
  });

  return router;
};
