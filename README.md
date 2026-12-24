# VoxHub

Aplikacija za izdavanje i prodaju nekretnina, za vlasnike, turiste i radnike.
React Native + Expo, Node.js + Express, PostgreSQL (Supabase).

Bezbednosna analiza, kontrole i testovi: [docs/OWASP.md](docs/OWASP.md)

## Proba bez podešavanja

Potreban je Node.js 22 ili noviji. Baza je privremena, a mejlovi se ispisuju u
terminalu, pa nisu potrebni ni Supabase ni Gmail.

Prvi terminal, backend:

```bash
cd backend
npm ci
npm run demo
```

Drugi terminal, aplikacija. Kopiraj `.env.example` u `.env.local`, pa:

```bash
npm ci
npx expo start --web --port 8081
```

Posle registracije otvori link za potvrdu koji se ispisao u prvom terminalu.

## Rad sa pravom bazom

1. Kopiraj `backend/.env.example` u `backend/.env` i popuni vrednosti.
2. U folderu `backend` pokreni `npm run dev`.

Server se ne pokreće ako nešto obavezno nedostaje ili je `JWT_SECRET` kraći od
32 znaka. Telefon ne vidi `localhost` računara, pa za Expo Go u `.env.local`
upiši adresu računara u mreži, npr. `EXPO_PUBLIC_API_URL=http://192.168.1.10:5000`.

## Testovi

```bash
cd backend
npm test
npm audit
```

Testovi koriste PostgreSQL u memoriji i nikad ne pristupaju pravoj bazi.
