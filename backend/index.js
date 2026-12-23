const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
require("dotenv").config();
const { Pool } = require("pg");
const { Server } = require("socket.io");
const http = require("http");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

io.on("connection", (socket) => {
  console.log("Korisnik se povezao:", socket.id);

  socket.on("join-chat", (chatId) => {
    socket.join(chatId);
    console.log(`Pridružen chat-u: ${chatId}`);
  });

  socket.on("send-message", (data) => {
    io.to(data.chatId).emit("new-message", data);
  });

  socket.on("disconnect", () => {
    console.log("Korisnik se odjavio");
  });

  socket.on("join-user", (userId) => {
    socket.join(`user-${userId}`);
  });
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

async function cleanupCityChat(city) {
  console.log("cleanupCityChat pozvan za:", city);
  if (!city) return;

  try {
    const chatResult = await pool.query(
      `SELECT id FROM chats WHERE type = 'group' AND city = $1 LIMIT 1`,
      [city]
    );
    console.log("Pronađen chat:", chatResult.rows);

    if (chatResult.rows.length === 0) return;

    const chatId = chatResult.rows[0].id;

    const usersFromCity = await pool.query(
      `SELECT 1 FROM users WHERE city = $1 LIMIT 1`,
      [city]
    );
    console.log("Korisnici iz grada:", usersFromCity.rows.length);

    const apartmentsInCity = await pool.query(
      `SELECT 1 FROM apartments WHERE city = $1 LIMIT 1`,
      [city]
    );
    console.log("Apartmani u gradu:", apartmentsInCity.rows.length);

    if (usersFromCity.rows.length === 0 && apartmentsInCity.rows.length === 0) {
      await pool.query("DELETE FROM messages WHERE chat_id = $1", [chatId]);
      await pool.query("DELETE FROM chat_members WHERE chat_id = $1", [chatId]);
      await pool.query("DELETE FROM chats WHERE id = $1", [chatId]);
      console.log(`Obrisan prazan grupni chat za grad: ${city}`);
    }
  } catch (err) {
    console.error("Greška u cleanupCityChat:", err);
  }
}

// Email transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

app.get("/", (req, res) => {
  res.send("VoxHub Backend radi!");
});

app.get("/test-db", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({ time: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// TEST EMAIL
app.get("/test-email", async (req, res) => {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: process.env.EMAIL_USER,
      subject: "Test VoxHub",
      text: "Ako ovo vidiš, mejl radi!",
    });
    console.log("Test mejl poslat:", info.response);
    res.send("Mejl poslat, proveri inbox");
  } catch (err) {
    console.error("Greška:", err.message);
    res.status(500).send(err.message);
  }
});

// REGISTRACIJA
app.post("/register", async (req, res) => {
  const { email, password, name, role, phone, city } = req.body;

  try {
    const userExists = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );
    if (userExists.rows.length > 0) {
      return res.status(400).json({ error: "Email već postoji" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userRole = (role || "turista").toLowerCase();
    const verificationToken = crypto.randomBytes(32).toString("hex");

    const newUser = await pool.query(
      `INSERT INTO users (email, password_hash, name, role, phone, city, verification_token, is_verified) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, false) 
       RETURNING id, email, name, role`,
      [
        email,
        hashedPassword,
        name || email.split("@")[0],
        userRole,
        phone || null,
        city || null,
        verificationToken,
      ]
    );

    await pool.query(`INSERT INTO user_roles (user_id, role) VALUES ($1, $2)`, [
      newUser.rows[0].id,
      userRole,
    ]);

    const verificationLink = `https://voxhub.onrender.com/verify-email?token=${verificationToken}`;

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: "VoxHub - Verifikacija naloga",
      html: `
        <h2>Dobrodošao u VoxHub!</h2>
        <p>Klikni na dugme ispod da verifikuješ svoj nalog:</p>
        <a href="${verificationLink}" 
           style="background:#007bff;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">
           Verifikuj nalog
        </a>
        <p>Ili kopiraj ovaj link u browser:</p>
        <p>${verificationLink}</p>
      `,
    };

    console.log("Pokušavam da pošaljem mejl na:", email);
    console.log("EMAIL_USER:", process.env.EMAIL_USER);

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log("Mejl poslat uspešno:", info.response);
    } catch (mailErr) {
      console.error("Greška pri slanju mejla:", mailErr.message);
    }

    res.status(201).json({
      message: "Registracija uspešna. Proveri email da verifikuješ nalog.",
      user: newUser.rows[0],
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ error: "Greška pri registraciji", details: err.message });
  }
});

// VERIFIKACIJA EMAIL-a
app.get("/verify-email", async (req, res) => {
  const { token } = req.query;
  console.log("=== VERIFY EMAIL ===");
  console.log("Token:", token);

  if (!token) {
    return res.status(400).send("Token nije prosleđen");
  }

  try {
    const result = await pool.query(
      `UPDATE users 
       SET is_verified = true, verification_token = null 
       WHERE verification_token = $1 
       RETURNING id, name, city, role`,
      [token]
    );

    console.log("Row count:", result.rowCount);
    console.log("User:", result.rows[0]);

    if (result.rowCount === 0) {
      return res.status(400).send("Nevažeći ili već iskorišćen token");
    }

    const user = result.rows[0];

    if (user.city) {
      console.log("Grad postoji:", user.city);
      try {
        const existingChat = await pool.query(
          `SELECT id FROM chats WHERE type = 'group' AND city = $1 LIMIT 1`,
          [user.city]
        );
        console.log("Existing chat:", existingChat.rows);

        let chatId;
        if (existingChat.rows.length > 0) {
          chatId = existingChat.rows[0].id;
        } else {
          const newChat = await pool.query(
            `INSERT INTO chats (name, type, city) VALUES ($1, 'group', $2) RETURNING id`,
            [`Chat ${user.city}`, user.city]
          );
          chatId = newChat.rows[0].id;
          console.log("Kreiran novi chat:", chatId);
        }

        const alreadyMember = await pool.query(
          `SELECT 1 FROM chat_members WHERE chat_id = $1 AND user_id = $2`,
          [chatId, user.id]
        );

        if (alreadyMember.rows.length === 0) {
          await pool.query(
            `INSERT INTO chat_members (chat_id, user_id, status) VALUES ($1, $2, 'accepted')`,
            [chatId, user.id]
          );
          console.log("Dodat u chat_members");
        }
      } catch (chatErr) {
        console.error("GREŠKA U CHAT DELU:", chatErr);
      }
    } else {
      console.log("Nema grada");
    }

    res.send(`
      <html>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h2 style="color: #28a745;">Nalog je uspešno verifikovan!</h2>
          <p>Sada možeš da se uloguješ u VoxHub.</p>
        </body>
      </html>
    `);
  } catch (err) {
    console.error("GLAVNA GREŠKA:", err);
    res.status(500).send("Greška pri verifikaciji");
  }
});

// LOGIN
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await pool.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);
    if (user.rows.length === 0) {
      return res.status(400).json({ error: "Pogrešan email ili lozinka" });
    }

    if (!user.rows[0].is_verified) {
      return res
        .status(400)
        .json({ error: "Nalog nije verifikovan. Proveri email." });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.rows[0].password_hash
    );
    if (!validPassword) {
      return res.status(400).json({ error: "Pogrešan email ili lozinka" });
    }

    const token = jwt.sign(
      {
        id: user.rows[0].id,
        email: user.rows[0].email,
        role: user.rows[0].role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user.rows[0].id,
        email: user.rows[0].email,
        name: user.rows[0].name,
        role: user.rows[0].role,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri prijavi" });
  }
});

// AŽURIRAJ GRAD
app.post("/update-city", async (req, res) => {
  const { email, city } = req.body;

  if (!email) {
    return res.status(400).json({ error: "Email je obavezan" });
  }

  try {
    const result = await pool.query(
      `UPDATE users SET city = $1 WHERE email = $2 RETURNING id, email, name, role, city`,
      [city || null, email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Korisnik nije pronađen" });
    }

    const user = result.rows[0];

    // Ako ima grad, dodaj ga u grupni chat
    if (user.city) {
      const existingChat = await pool.query(
        `SELECT id FROM chats WHERE type = 'group' AND city = $1 LIMIT 1`,
        [user.city]
      );

      let chatId;

      if (existingChat.rows.length > 0) {
        chatId = existingChat.rows[0].id;
      } else {
        const newChat = await pool.query(
          `INSERT INTO chats (name, type, city) VALUES ($1, 'group', $2) RETURNING id`,
          [`Chat ${user.city}`, user.city]
        );
        chatId = newChat.rows[0].id;
      }

      await pool.query(
        `INSERT INTO chat_members (chat_id, user_id, status) 
         VALUES ($1, $2, 'accepted')
         ON CONFLICT (chat_id, user_id) DO NOTHING`,
        [chatId, user.id]
      );
    }

    res.json({ message: "Grad ažuriran", user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri ažuriranju grada" });
  }
});

// Pošalji mejl radniku za pristup apartmanu
app.post("/send-access-email", async (req, res) => {
  const { workerEmail, apartmentName, apartmentId, ownerName } = req.body;

  if (!workerEmail || !apartmentName) {
    return res.status(400).json({ error: "Nedostaju podaci" });
  }

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: workerEmail,
    subject: `Pristup apartmanu: ${apartmentName}`,
    html: `
      <h2>Pozdrav,</h2>
      <p>Vlasnik <strong>${ownerName || "nekretnine"}</strong> ti je poslao pristup za apartman <strong>${apartmentName}</strong>.</p>
      <p>Klikni na dugme ispod da prihvatiš pristup:</p>
      <a href="https://voxhub.onrender.com/accept-access?apartmentId=${apartmentId}&email=${encodeURIComponent(workerEmail)}" 
         style="display:inline-block;padding:12px 24px;background:#007bff;color:white;text-decoration:none;border-radius:6px;margin:10px 0;">
        Prihvati pristup
      </a>
      <p>Ako ne želiš pristup, možeš ignorisati ovaj mejl.</p>
      <br/>
      <p>VoxHub</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    res.json({ message: "Mejl poslat" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri slanju mejla" });
  }
});

// GET svi apartmani
app.get("/apartments", async (req, res) => {
  const { owner_id } = req.query;

  try {
    let query = `
      SELECT a.*, 
             COALESCE(
               json_agg(
                 json_build_object('id', ai.id, 'image_url', ai.image_url)
               ) FILTER (WHERE ai.id IS NOT NULL),
               '[]'
             ) as images
      FROM apartments a
      LEFT JOIN apartment_images ai ON a.id = ai.apartment_id
    `;

    const values = [];

    if (owner_id) {
      query += ` WHERE a.owner_id = $1`;
      values.push(owner_id);
    }

    query += ` GROUP BY a.id ORDER BY a.created_at DESC`;

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST novi apartman
app.post("/apartments", async (req, res) => {
  const {
    owner_id,
    name,
    city,
    address,
    description,
    price_per_night,
    lat,
    lng,
    images,
    ownerName,
    ownerEmail,
    ownerPhone,
    forSale,
    maxGuests,
    amenities,
    type,
  } = req.body;
  console.log("Primio owner_id:", owner_id);
  try {
    const result = await pool.query(
      `INSERT INTO apartments 
        (owner_id, name, city, address, description, price_per_night, lat, lng,
         owner_name, owner_email, owner_phone, for_sale, max_guests, amenities, type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING *`,
      [
        owner_id || null,
        name,
        city,
        address || null,
        description || null,
        price_per_night || null,
        lat || null,
        lng || null,
        ownerName || null,
        ownerEmail || null,
        ownerPhone || null,
        forSale || false,
        maxGuests || 1,
        amenities || [],
        type || "Apartman",
      ]
    );

    const apartment = result.rows[0];

    if (images && images.length > 0) {
      for (const imageUrl of images) {
        await pool.query(
          `INSERT INTO apartment_images (apartment_id, image_url) VALUES ($1, $2)`,
          [apartment.id, imageUrl]
        );
      }
    }

    if (city && owner_id) {
      try {
        const existingChat = await pool.query(
          `SELECT id FROM chats WHERE type = 'group' AND city = $1 LIMIT 1`,
          [city]
        );

        let chatId;
        if (existingChat.rows.length > 0) {
          chatId = existingChat.rows[0].id;
        } else {
          const newChat = await pool.query(
            `INSERT INTO chats (name, type, city) VALUES ($1, 'group', $2) RETURNING id`,
            [`Chat ${city}`, city]
          );
          chatId = newChat.rows[0].id;
        }

        const alreadyMember = await pool.query(
          `SELECT 1 FROM chat_members WHERE chat_id = $1 AND user_id = $2`,
          [chatId, owner_id]
        );

        if (alreadyMember.rows.length === 0) {
          await pool.query(
            `INSERT INTO chat_members (chat_id, user_id, status) VALUES ($1, $2, 'accepted')`,
            [chatId, owner_id]
          );
        }
      } catch (err) {
        console.error("Greška pri dodavanju vlasnika u gradski chat:", err);
      }
    }

    io.emit("apartment-created", { ...apartment, images: images || [] });

    res.status(201).json({ ...apartment, images: images || [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// BRISANJE NEKRETNINE
app.delete("/apartments/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query("DELETE FROM apartment_images WHERE apartment_id = $1", [
      id,
    ]);

    const result = await pool.query(
      "DELETE FROM apartments WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Nekretnina nije pronađena" });
    }

    // Očisti grupni chat grada ako više nema nikoga
    const deleted = result.rows[0];
    if (deleted.city) {
      await cleanupCityChat(deleted.city);
    }

    io.emit("apartment-deleted", { id });

    res.json({ message: "Nekretnina uspešno obrisana" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri brisanju" });
  }
});

// PUT - IZMENA NEKRETNINE
app.put("/apartments/:id", async (req, res) => {
  const { id } = req.params;
  const {
    name,
    city,
    address,
    description,
    images,
    owner_name,
    owner_email,
    owner_phone,
    max_guests,
    amenities,
    price_per_night,
  } = req.body;

  console.log("=== AMENITIES STIGLE ===");
  console.log(amenities);

  try {
    const result = await pool.query(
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
        name,
        city,
        address,
        description,
        owner_name,
        owner_email,
        owner_phone,
        max_guests,
        amenities || [],
        price_per_night,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Nekretnina nije pronađena" });
    }

    // Ažuriraj slike ako su poslate
    if (images && Array.isArray(images)) {
      await pool.query("DELETE FROM apartment_images WHERE apartment_id = $1", [
        id,
      ]);
      for (const imageUrl of images) {
        await pool.query(
          `INSERT INTO apartment_images (apartment_id, image_url) VALUES ($1, $2)`,
          [id, imageUrl]
        );
      }
    }

    res.json({ ...result.rows[0], images: images || [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// AŽURIRAJ APARTMAN (price_rules i ostalo)
app.patch("/apartments/:id", async (req, res) => {
  const { id } = req.params;
  const { price_rules } = req.body;

  try {
    const result = await pool.query(
      `UPDATE apartments 
       SET price_rules = COALESCE($1, price_rules)
       WHERE id = $2 
       RETURNING *`,
      [price_rules || null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Apartman nije pronađen" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST novi booking (gost)
app.post("/bookings", async (req, res) => {
  const {
    apartment_id,
    start_date,
    end_date,
    status,
    total_price,
    guest_name,
    guest_phone,
    guests_count,
  } = req.body;

  if (!apartment_id || !start_date || !end_date) {
    return res.status(400).json({ error: "Nedostaju obavezni podaci" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO bookings 
        (apartment_id, start_date, end_date, status, total_price, guest_name, guest_phone, guests_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        apartment_id,
        start_date,
        end_date,
        status || "confirmed",
        total_price || 0,
        guest_name || null,
        guest_phone || null,
        guests_count || 1,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ==================== CHATOVI ====================

// Dohvati sve chatove u kojima je korisnik
app.get("/my-chats", async (req, res) => {
  const { userId } = req.query;

  if (!userId) {
    return res.status(400).json({ error: "userId je obavezan" });
  }

  try {
    const result = await pool.query(
      `
      SELECT 
        c.id,
        c.name,
        c.type,
        c.city,
        c.created_at,
        cm.status,
        (
          SELECT text 
          FROM messages 
          WHERE chat_id = c.id 
          ORDER BY created_at DESC 
          LIMIT 1
        ) AS last_message,
        (
          SELECT created_at 
          FROM messages 
          WHERE chat_id = c.id 
          ORDER BY created_at DESC 
          LIMIT 1
        ) AS last_message_at,
        (
          SELECT COUNT(*)::int
          FROM messages m
          WHERE m.chat_id = c.id 
            AND m.sender_id != $1
            AND (cm.last_read_at IS NULL OR m.created_at > cm.last_read_at)
        ) AS unread_count,
       CASE 
          WHEN c.type = 'private' THEN (
            SELECT STRING_AGG(u.name, ', ')
            FROM chat_members cm2
            JOIN users u ON u.id = cm2.user_id
            WHERE cm2.chat_id = c.id AND cm2.user_id != $1
          )
          ELSE c.name
        END AS display_name
      FROM chats c
      JOIN chat_members cm ON cm.chat_id = c.id
      WHERE cm.user_id = $1
      ORDER BY last_message_at DESC NULLS LAST, c.created_at DESC
      `,
      [userId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri dohvatanju chatova" });
  }
});

// Poruke jednog chata
app.get("/chats/:id/messages", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT 
        m.id,
        m.text,
        m.created_at,
        m.sender_id,
        u.name AS sender_name
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.chat_id = $1
      ORDER BY m.created_at ASC
      `,
      [id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri dohvatanju poruka" });
  }
});

// Pošalji poruku
app.post("/chats/:id/messages", async (req, res) => {
  const { id } = req.params;
  const { senderId, text } = req.body;

  if (!text?.trim()) {
    return res.status(400).json({ error: "Poruka je prazna" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO messages (chat_id, sender_id, text) 
       VALUES ($1, $2, $3) 
       RETURNING *`,
      [id, senderId, text.trim()]
    );

    const message = result.rows[0];

    io.to(id).emit("new-message", message);

    const membersResult = await pool.query(
      "SELECT user_id FROM chat_members WHERE chat_id = $1",
      [id]
    );

    for (const member of membersResult.rows) {
      const isSender = member.user_id === senderId;

      let unreadCount = 0;
      if (!isSender) {
        const unreadResult = await pool.query(
          `SELECT COUNT(*) as count 
           FROM messages 
           WHERE chat_id = $1 AND sender_id != $2`,
          [id, member.user_id]
        );
        unreadCount = parseInt(unreadResult.rows[0].count) || 0;
      }

      io.to("user-" + member.user_id).emit("chat-updated", {
        id,
        last_message: text.trim(),
        last_message_at: new Date().toISOString(),
        unread_count: unreadCount,
        status: "accepted",
      });
    }

    res.json(message);
  } catch (err) {
    console.error("Greška u /messages:", err);
    res.status(500).json({ error: "Greška pri slanju poruke" });
  }
});

app.post("/chats/:id/read", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: "userId je obavezan" });

  try {
    await pool.query(
      `UPDATE chat_members 
       SET last_read_at = NOW() 
       WHERE chat_id = $1 AND user_id = $2`,
      [id, userId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

// Obriši privatni chat
app.delete("/chats/:id", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: "userId je obavezan" });
  }

  try {
    // Proveri da li je privatni chat i da li je korisnik član
    const chat = await pool.query(
      `SELECT c.type 
       FROM chats c
       JOIN chat_members cm ON cm.chat_id = c.id
       WHERE c.id = $1 AND cm.user_id = $2`,
      [id, userId]
    );

    if (chat.rows.length === 0) {
      return res.status(404).json({ error: "Chat nije pronađen" });
    }

    if (chat.rows[0].type !== "private") {
      return res
        .status(400)
        .json({ error: "Samo privatni chatovi se mogu obrisati" });
    }

    // Pre brisanja uzmi članove
    const membersResult = await pool.query(
      "SELECT user_id FROM chat_members WHERE chat_id = $1",
      [id]
    );

    // Obriši sve vezano za chat
    await pool.query("DELETE FROM messages WHERE chat_id = $1", [id]);
    await pool.query("DELETE FROM chat_members WHERE chat_id = $1", [id]);
    await pool.query("DELETE FROM chats WHERE id = $1", [id]);

    // Obavesti samo članove
    membersResult.rows.forEach((m) => {
      io.to(`user-${m.user_id}`).emit("chat-deleted", { id });
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri brisanju chata" });
  }
});

// Prihvati chat
app.post("/chats/:id/accept", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    await pool.query(
      `UPDATE chat_members SET status = 'accepted' WHERE chat_id = $1 AND user_id = $2`,
      [id, userId]
    );

    // Uzmi sve članove
    const members = await pool.query(
      `SELECT user_id FROM chat_members WHERE chat_id = $1`,
      [id]
    );

    const usersResult = await pool.query(
      `SELECT id, name FROM users WHERE id = ANY($1)`,
      [members.rows.map((m) => m.user_id)]
    );

    // Obavesti sve članove sa ažuriranim imenom
    members.rows.forEach((m) => {
      const otherNames = usersResult.rows
        .filter((u) => u.id !== m.user_id)
        .map((u) => u.name)
        .join(", ");

      io.to(`user-${m.user_id}`).emit("chat-updated", {
        id,
        display_name: otherNames || "Privatni grupni chat",
        // Status šalji samo onome koji je prihvatio
        ...(m.user_id === userId ? { status: "accepted" } : {}),
      });
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

// Odbij chat (briše ga)
app.post("/chats/:id/decline", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    // Ukloni samo ovog korisnika
    await pool.query(
      `DELETE FROM chat_members WHERE chat_id = $1 AND user_id = $2`,
      [id, userId]
    );

    // Proveri koliko članova je ostalo
    const remaining = await pool.query(
      `SELECT user_id, status FROM chat_members WHERE chat_id = $1`,
      [id]
    );

    // Ako je ostao samo kreator (ili niko), obriši chat
    const acceptedOrPending = remaining.rows.filter(
      (m) => m.status === "accepted" || m.status === "pending"
    );

    if (acceptedOrPending.length <= 1) {
      // Obriši chat
      await pool.query("DELETE FROM messages WHERE chat_id = $1", [id]);
      await pool.query("DELETE FROM chat_members WHERE chat_id = $1", [id]);
      await pool.query("DELETE FROM chats WHERE id = $1", [id]);

      // Obavesti sve koji su bili članovi
      remaining.rows.forEach((m) => {
        io.to(`user-${m.user_id}`).emit("chat-deleted", { id });
      });
      io.to(`user-${userId}`).emit("chat-deleted", { id });
    } else {
      // Obavesti samo onog koji je odbio
      io.to(`user-${userId}`).emit("chat-deleted", { id });

      // Obavesti ostale da je neko izašao (osveži display_name)
      const usersResult = await pool.query(
        `SELECT id, name FROM users WHERE id = ANY($1)`,
        [remaining.rows.map((m) => m.user_id)]
      );

      remaining.rows.forEach((m) => {
        const otherNames = usersResult.rows
          .filter((u) => u.id !== m.user_id)
          .map((u) => u.name)
          .join(", ");

        io.to(`user-${m.user_id}`).emit("chat-updated", {
          id,
          display_name: otherNames || "Privatni grupni chat",
        });
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

app.get("/users", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email FROM users ORDER BY name"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri učitavanju korisnika" });
  }
});

app.post("/chats", async (req, res) => {
  const { type, members, createdBy, isGroup } = req.body;

  if (type !== "private" || !Array.isArray(members) || members.length < 2) {
    return res.status(400).json({ error: "Neispravni podaci" });
  }

  try {
    const chatName = isGroup ? "Privatni grupni chat" : "Privatni chat";

    const newChat = await pool.query(
      `INSERT INTO chats (name, type) VALUES ($1, $2) RETURNING *`,
      [chatName, type]
    );
    const chatId = newChat.rows[0].id;

    // Kreator je accepted
    await pool.query(
      `INSERT INTO chat_members (chat_id, user_id, status) VALUES ($1, $2, 'accepted')`,
      [chatId, createdBy]
    );

    // Ostali su pending
    for (const memberId of members) {
      if (memberId !== createdBy) {
        await pool.query(
          `INSERT INTO chat_members (chat_id, user_id, status) VALUES ($1, $2, 'pending')`,
          [chatId, memberId]
        );
      }
    }

    // Obavesti sve
    const usersResult = await pool.query(
      `SELECT id, name FROM users WHERE id = ANY($1)`,
      [members]
    );

    members.forEach((memberId) => {
      const otherNames = usersResult.rows
        .filter((u) => u.id !== memberId)
        .map((u) => u.name)
        .join(", ");

      const chatForMember = {
        ...newChat.rows[0],
        display_name: otherNames || chatName,
        status: memberId === createdBy ? "accepted" : "pending",
        last_message: null,
        unread_count: 0,
      };

      io.to(`user-${memberId}`).emit("chat-created", chatForMember);
    });

    res.json({ id: chatId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška pri kreiranju chata" });
  }
});

// Dohvati sve grupne chatove
app.get("/group-chats", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, city FROM chats WHERE type = 'group' ORDER BY name`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

// Pridruži se grupnom chatu
app.post("/chats/:id/join", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    await pool.query(
      `INSERT INTO chat_members (chat_id, user_id, status) 
       VALUES ($1, $2, 'accepted')
       ON CONFLICT (chat_id, user_id) DO NOTHING`,
      [id, userId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

app.post("/chats/:id/leave", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    await pool.query(
      `DELETE FROM chat_members WHERE chat_id = $1 AND user_id = $2`,
      [id, userId]
    );

    const remaining = await pool.query(
      `SELECT user_id FROM chat_members WHERE chat_id = $1`,
      [id]
    );

    if (remaining.rows.length <= 1) {
      // Obriši chat ako je ostao 1 ili 0
      await pool.query("DELETE FROM messages WHERE chat_id = $1", [id]);
      await pool.query("DELETE FROM chat_members WHERE chat_id = $1", [id]);
      await pool.query("DELETE FROM chats WHERE id = $1", [id]);

      remaining.rows.forEach((m) => {
        io.to(`user-${m.user_id}`).emit("chat-deleted", { id });
      });
      io.to(`user-${userId}`).emit("chat-deleted", { id });
    } else {
      // Ažuriraj imena ostalima
      const usersResult = await pool.query(
        `SELECT id, name FROM users WHERE id = ANY($1)`,
        [remaining.rows.map((m) => m.user_id)]
      );

      remaining.rows.forEach((m) => {
        const otherNames = usersResult.rows
          .filter((u) => u.id !== m.user_id)
          .map((u) => u.name)
          .join(", ");

        io.to(`user-${m.user_id}`).emit("chat-updated", {
          id,
          display_name: otherNames || "Privatni grupni chat",
        });
      });

      io.to(`user-${userId}`).emit("chat-deleted", { id });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

// Izmeni poruku
app.patch("/messages/:id", async (req, res) => {
  const { id } = req.params;
  const { text, userId } = req.body;

  try {
    const result = await pool.query(
      `UPDATE messages SET text = $1 WHERE id = $2 AND sender_id = $3 RETURNING *`,
      [text, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Poruka nije pronađena" });
    }

    const message = result.rows[0];
    io.to(message.chat_id).emit("message-updated", message);
    res.json(message);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

// Obriši poruku
app.delete("/messages/:id", async (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  try {
    const msg = await pool.query(
      `SELECT chat_id FROM messages WHERE id = $1 AND sender_id = $2`,
      [id, userId]
    );

    if (msg.rows.length === 0) {
      return res.status(404).json({ error: "Poruka nije pronađena" });
    }

    const chatId = msg.rows[0].chat_id;
    await pool.query("DELETE FROM messages WHERE id = $1", [id]);

    io.to(chatId).emit("message-deleted", { id, chatId });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Greška" });
  }
});

async function deleteOldMessages() {
  try {
    const result = await pool.query(
      `DELETE FROM messages 
       WHERE created_at < NOW() - INTERVAL '7 days'`
    );
    console.log(`Obrisano ${result.rowCount} starih poruka`);
  } catch (err) {
    console.error("Greška pri brisanju starih poruka:", err);
  }
}

deleteOldMessages();
setInterval(deleteOldMessages, 6 * 60 * 60 * 1000);

app.get("/accept-access", async (req, res) => {
  const { apartmentId, email } = req.query;

  if (!apartmentId || !email) {
    return res.status(400).send("Nedostaju podaci");
  }

  try {
    const userResult = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).send("Korisnik nije pronađen");
    }

    const userId = userResult.rows[0].id;

    await pool.query(
      `INSERT INTO apartment_access (apartment_id, user_id) 
       VALUES ($1, $2) 
       ON CONFLICT DO NOTHING`,
      [apartmentId, userId]
    );

    io.emit("apartment-access-granted", { apartmentId, userId });

    res.send(`
      <html>
        <body style="font-family: Arial; text-align: center; padding: 50px;">
          <h2 style="color: #28a745;">Pristup je prihvaćen!</h2>
          <p>Sada možeš da vidiš apartman u aplikaciji.</p>
          <p>Možeš zatvoriti ovu stranicu.</p>
        </body>
      </html>
    `);
  } catch (err) {
    console.error(err);
    res.status(500).send("Greška pri prihvatanju pristupa");
  }
});

// GET tiketi
app.get("/tickets", async (req, res) => {
  const { userId, role } = req.query;

  try {
    let query = `
      SELECT t.*, u.name as created_by_name
      FROM tickets t
      JOIN users u ON u.id = t.user_id
    `;
    const values = [];

    if (role === "vlasnik" && userId) {
      // Vlasnik vidi svoje + tuđe (sve)
      // Filter se radi na frontu
    }

    query += " ORDER BY t.created_at DESC";

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// POST novi tiket
app.post("/tickets", async (req, res) => {
  const { user_id, title, description, apartment, location } = req.body;

  if (!user_id || !title) {
    return res.status(400).json({ error: "Nedostaju podaci" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO tickets (user_id, title, description, apartment, location, status)
       VALUES ($1, $2, $3, $4, $5, 'otvoren')
       RETURNING *`,
      [user_id, title, description || null, apartment || null, location || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE tiket
app.delete("/tickets/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query("DELETE FROM tickets WHERE id = $1", [id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server radi na portu ${PORT}`);
});
