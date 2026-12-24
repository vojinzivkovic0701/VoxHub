// Bezbednosni događaji kao JSON, jedan red po događaju (A09). JSON.stringify
// escape-uje nove redove, pa korisnički unos ne može da lažira red u logu.
// Ovde nikad ne idu lozinke, tokeni ni tekst poruka.

const maskEmail = (email) =>
  String(email || "").replace(/^(.).*(@.*)$/, "$1***$2");

function audit(event, req, details = {}) {
  console.log(
    JSON.stringify({
      type: "audit",
      time: new Date().toISOString(),
      event,
      requestId: req?.id,
      ip: req?.ip,
      userId: req?.user?.id,
      method: req?.method,
      path: req?.path,
      ...details,
    })
  );
}

module.exports = { audit, maskEmail };
