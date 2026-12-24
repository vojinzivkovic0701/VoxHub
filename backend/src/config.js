// Učitava i proverava podešavanja. Aplikacija ne sme da se pokrene sa slabom
// ili praznom konfiguracijom (OWASP A02, A04).

const list = (value) =>
  (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === "production";
  const errors = [];

  for (const key of ["DATABASE_URL", "JWT_SECRET", "EMAIL_USER", "EMAIL_PASS"]) {
    if (!env[key]) errors.push(`Nedostaje promenljiva ${key}`);
  }
  if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
    errors.push("JWT_SECRET mora imati bar 32 znaka");
  }

  const corsOrigins = list(env.CORS_ORIGINS);
  if (corsOrigins.includes("*")) {
    errors.push("CORS_ORIGINS ne sme biti *; navedi tačne adrese");
  }

  if (errors.length > 0) {
    throw new Error(`Neispravna konfiguracija:\n- ${errors.join("\n- ")}`);
  }

  return {
    isProduction,
    port: Number(env.PORT) || 5000,
    databaseUrl: env.DATABASE_URL,
    // PEM sertifikat Supabase CA (Dashboard > Database Settings > SSL)
    dbSslCa: env.DB_SSL_CA ? env.DB_SSL_CA.replace(/\\n/g, "\n") : null,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: "12h",
    emailUser: env.EMAIL_USER,
    emailPass: env.EMAIL_PASS,
    baseUrl: (env.APP_BASE_URL || "https://voxhub.onrender.com").replace(
      /\/$/,
      ""
    ),
    corsOrigins:
      corsOrigins.length > 0 || isProduction
        ? corsOrigins
        : ["http://localhost:8081", "http://localhost:19006"],
    // Broj proxy servera ispred aplikacije. Na Render-u bar 1.
    trustProxy: env.TRUST_PROXY
      ? Number(env.TRUST_PROXY)
      : isProduction
        ? 1
        : 0,
    adminEmails: list(env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
    limits: {
      general: 600, // zahteva po IP adresi u minutu
      loginPerAccount: 5, // neuspešnih prijava po IP + email za 15 min
      loginPerIp: 30, // neuspešnih prijava po IP adresi za 15 min
      registerPerIp: 10, // registracija po IP adresi na sat
      registerPerEmail: 3, // mejlova na istu adresu na sat
      invitesPerUser: 10, // pozivnica radnicima po korisniku na sat
    },
  };
}

module.exports = { loadConfig };
