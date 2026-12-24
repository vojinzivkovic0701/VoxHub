const { z } = require("zod");
const { HttpError } = require("./errors");

// ID može biti UUID ili pozitivan ceo broj, jer šema baze nije u repou.
const id = z
  .union([z.string(), z.number()])
  .transform(String)
  .refine(
    (v) =>
      /^[1-9]\d{0,17}$/.test(v) ||
      /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v),
    "neispravan ID"
  );

const text = (max) => z.string().trim().max(max);
const optionalText = (max) => text(max).nullish();
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const price = z.coerce.number().min(0).max(100_000_000);

const COMMON_PASSWORDS = new Set([
  "1234567890",
  "0123456789",
  "password123",
  "password1234",
  "qwertyuiop",
  "lozinka123",
  "lozinka1234",
  "voxhub1234",
]);

const password = z
  .string()
  .min(10, "lozinka mora imati bar 10 znakova")
  // bcrypt koristi samo prva 72 bajta
  .refine((v) => Buffer.byteLength(v) <= 72, "lozinka je predugačka")
  .refine(
    (v) => !COMMON_PASSWORDS.has(v.toLowerCase()) && !/^(.)\1+$/.test(v),
    "lozinka je previše česta"
  );

// Bez javascript: i SVG adresa. file/content/blob šalje birač slika u aplikaciji.
const imageUrl = z
  .string()
  .max(90_000)
  .regex(
    /^(https:\/\/|file:\/\/|content:\/\/|ph:\/\/|blob:|data:image\/(png|jpe?g|webp|gif|heic);base64,)/i,
    "nedozvoljena adresa slike"
  );
const images = z.array(imageUrl).max(20);

const date = z.iso.date();
// Period cene: DD.MM. ili DD.MM.GGGG
const dayMonth = z
  .string()
  .regex(/^(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])(\.(\d{4}\.?)?)?$/);

const priceRules = z.object({
  basePrice: price,
  monthlyPrices: z
    .partialRecord(z.string().regex(/^([0-9]|1[01])$/), price)
    .default({}),
  specialRanges: z
    .array(z.object({ from: dayMonth, to: dayMonth, price }))
    .max(100)
    .default([]),
});

const apartmentCommon = {
  address: optionalText(300),
  description: optionalText(5000),
  price_per_night: price.nullish(),
  max_guests: z.coerce.number().int().min(1).max(100).nullish(),
  amenities: z.array(text(50)).max(50).nullish(),
};

const schemas = {
  idParam: z.object({ id }),

  // Admin se ne može izabrati pri registraciji.
  register: z.object({
    email,
    password,
    name: optionalText(100),
    role: z
      .string()
      .toLowerCase()
      .pipe(z.enum(["turista", "vlasnik", "radnik"]))
      .default("turista"),
    phone: optionalText(30),
    city: optionalText(100),
  }),
  login: z.object({ email, password: z.string().min(1).max(200) }),
  updateCity: z.object({ city: optionalText(100) }),

  apartmentList: z.object({ owner_id: id.optional() }),
  createApartment: z.object({
    ...apartmentCommon,
    name: text(150).min(1),
    city: text(100).min(1),
    lat: z.coerce.number().min(-90).max(90).nullish(),
    lng: z.coerce.number().min(-180).max(180).nullish(),
    images: images.nullish(),
    ownerName: optionalText(100),
    ownerEmail: email.nullish(),
    ownerPhone: optionalText(30),
    forSale: z.boolean().default(false),
    maxGuests: z.coerce.number().int().min(1).max(100).nullish(),
    type: optionalText(50),
  }),
  updateApartment: z.object({
    ...apartmentCommon,
    name: text(150).min(1).nullish(),
    city: text(100).min(1).nullish(),
    images: images.nullish(),
    owner_name: optionalText(100),
    owner_email: email.nullish(),
    owner_phone: optionalText(30),
  }),
  updatePrices: z.object({ price_rules: priceRules }),
  accessInvite: z.object({ workerEmail: email, apartmentId: id }),

  // total_price i status se namerno ne primaju: određuje ih server.
  createBooking: z
    .object({
      apartment_id: id,
      start_date: date,
      end_date: date,
      guest_name: optionalText(100),
      guest_phone: optionalText(30),
      guests_count: z.coerce.number().int().min(1).max(100).default(1),
    })
    .refine((b) => b.end_date > b.start_date, {
      path: ["end_date"],
      message: "odlazak mora biti posle dolaska",
    })
    .refine(
      (b) => Date.parse(b.end_date) - Date.parse(b.start_date) <= 366 * 864e5,
      { path: ["end_date"], message: "najviše godinu dana" }
    ),

  createChat: z
    .object({
      type: z.literal("private"),
      members: z.array(id).max(50).default([]),
      otherUserId: id.optional(),
      isGroup: z.boolean().default(false),
    }),
  message: z.object({ text: text(2000).min(1, "poruka je prazna") }),

  createTicket: z.object({
    title: text(200).min(1),
    description: optionalText(5000),
    apartment: optionalText(200),
    location: optionalText(200),
  }),
};

function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join(".") || "zahtev";
    throw new HttpError(400, `Neispravni podaci (${field}): ${issue.message}`);
  }
  return result.data;
}

module.exports = { schemas, parse };
