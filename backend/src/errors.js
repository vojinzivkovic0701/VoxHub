const { audit } = require("./audit");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// PostgreSQL greške koje je izazvao klijent, a ne kvar servera
const PG_ERRORS = {
  "22P02": [400, "Neispravan format podataka"],
  22001: [400, "Podatak je predugačak"],
  22003: [400, "Broj je van dozvoljenog opsega"],
  23503: [409, "Postoje povezani podaci ili stavka ne postoji"],
  23505: [409, "Podatak već postoji"],
};

function notFound(req, res) {
  res.status(404).json({ error: "Ruta ne postoji" });
}

// Klijent dobija opštu poruku i broj zahteva, a detalji ostaju u logu (A10).
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) {
    if (err.status === 403) {
      audit("access_denied", req, { reason: err.message });
    }
    return res.status(err.status).json({ error: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Neispravan JSON" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Zahtev je prevelik" });
  }
  if (PG_ERRORS[err.code]) {
    const [status, message] = PG_ERRORS[err.code];
    return res.status(status).json({ error: message });
  }

  console.error(
    JSON.stringify({
      type: "error",
      requestId: req.id,
      method: req.method,
      path: req.path,
      message: err.message,
      stack: err.stack,
    })
  );
  res.status(500).json({ error: "Greška na serveru", requestId: req.id });
}

module.exports = { HttpError, notFound, errorHandler };
