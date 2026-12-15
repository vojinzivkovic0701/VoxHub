const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "vojin.zivkovic0701@gmail.com",
    pass: "gkja oadw bxnr gsju",
  },
});

const sendVerificationEmail = async (email, token) => {
  const verificationLink = `http://localhost:5000/verify-email?token=${token}`;

  const mailOptions = {
    from: "tvoj.email@gmail.com",
    to: email,
    subject: "VoxHub - Verifikacija naloga",
    html: `
      <h2>Dobrodošao u VoxHub!</h2>
      <p>Klikni na dugme ispod da verifikuješ svoj nalog:</p>
      <a href="${verificationLink}" 
         style="background:#007bff;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">
         Verifikuj nalog
      </a>
      <p>Ili kopiraj link: ${verificationLink}</p>
    `,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = { sendVerificationEmail };
