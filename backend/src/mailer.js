const nodemailer = require("nodemailer");

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const singleLine = (value) => String(value ?? "").replace(/[\r\n]+/g, " ");

const button = (url, label) => `
  <a href="${escapeHtml(url)}"
     style="background:#007bff;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">
     ${escapeHtml(label)}
  </a>`;

const templates = {
  verification: ({ url }) => ({
    subject: "VoxHub - Verifikacija naloga",
    html: `
      <h2>Dobrodošao u VoxHub!</h2>
      <p>Klikni na dugme ispod da verifikuješ svoj nalog. Link važi 24 sata.</p>
      ${button(url, "Verifikuj nalog")}
      <p>Ili kopiraj ovaj link u browser:</p>
      <p>${escapeHtml(url)}</p>
      <p><strong>Ako se nisi registrovao, ne otvaraj link.</strong></p>`,
  }),
  alreadyRegistered: () => ({
    subject: "VoxHub - Već imaš nalog",
    html: `
      <h2>Već imaš VoxHub nalog</h2>
      <p>Neko je pokušao da se registruje sa ovom adresom. Ako si to bio ti, prijavi se postojećom lozinkom.</p>
      <p>Ako nisi, ne moraš ništa da radiš.</p>`,
  }),
  accessInvite: ({ url, apartmentName, ownerName }) => ({
    subject: singleLine(`Pristup apartmanu: ${apartmentName}`),
    html: `
      <h2>Pozdrav,</h2>
      <p>Vlasnik <strong>${escapeHtml(ownerName)}</strong> ti je poslao pristup za apartman <strong>${escapeHtml(apartmentName)}</strong>.</p>
      <p>Klikni na dugme ispod da prihvatiš pristup. Link važi 7 dana.</p>
      ${button(url, "Prihvati pristup")}
      <p>Ako ne želiš pristup, možeš ignorisati ovaj mejl.</p>
      <p>VoxHub</p>`,
  }),
};

function createMailer(config) {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: config.emailUser, pass: config.emailPass },
  });
  return (to, template, data) =>
    transporter.sendMail({
      from: config.emailUser,
      to,
      ...templates[template](data),
    });
}

module.exports = { createMailer, templates };
