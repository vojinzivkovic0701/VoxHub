# VoxHub: bezbednost po OWASP Top 10:2025

Stanje na dan 24.12.2026. Analiza se odnosi na commit `69f2f0b`, a izmene na granu `bezbednost-owasp`.

**Najvažniji nalaz:** server je pri prijavi izdavao JWT, ali ga nijedna ruta nije proveravala. Svako na internetu je mogao da čita tuđe poruke i menja tuđe nekretnine. Uz to je `backend/.env` sa pravim tajnama bio u javnom repou.

## Obavezno pre objavljivanja

Kod ne može sam da poništi tajne koje su već procurele. Ovo se radi ručno, ovim redom:

1. **Promeni lozinku baze** u Supabase (Database Settings) i proveri da li u bazi ima nepoznatih izmena.
2. **Opozovi Gmail App Password** i napravi novi.
3. **Napravi novi `JWT_SECRET`**: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Stari ima 22 znaka i server ga više ne prihvata.
4. Upiši nove vrednosti u **Render > Environment** i u lokalni `backend/.env`. Ako je Render do sada čitao `.env` iz repoa, bez ovog koraka se neće pokrenuti.
5. Na Render dodaj `NODE_ENV=production`, `ADMIN_EMAILS`, `CORS_ORIGINS` (ako postoji web verzija) i `DB_SSL_CA`.
6. Objavi **backend i aplikaciju zajedno**. Stara aplikacija ne šalje token, pa sa novim serverom ne radi.

Brisanje `.env` iz poslednje verzije ne uklanja ga iz istorije. Zato je promena tajni obavezna, a čišćenje istorije samo dodatak.

## Korak 1: Analiza

### Funkcionalnosti

| Funkcionalnost | Gde se čuva | Napomena |
|---|---|---|
| Registracija, potvrda mejla, prijava | baza | `routes/account.js` |
| Nekretnine, slike, cene po periodima | baza | `routes/apartments.js` |
| Upis gosta (rezervacija) | baza | radi je vlasnik, ne turista |
| Chat (privatni i gradski), uživo | baza + Socket.IO | poruke se brišu posle 7 dana |
| Tiketi | baza | vide ih vlasnici i radnici |
| Pozivnica radniku | baza + mejl | pristup se upisuje, ali ga još nijedna funkcija ne koristi |
| Favorites, ocene, profili radnika, Tech Support | **samo u memoriji aplikacije** | probni podaci, nema API-ja |

### Uloge

| Uloga | Sme |
|---|---|
| Gost (bez prijave) | registracija, prijava, potvrda mejla, prihvatanje pozivnice |
| Turista | pregled nekretnina, chat |
| Radnik | isto + tiketi |
| Vlasnik | isto + svoje nekretnine, cene, gosti i pozivnice |
| Admin | sve nad nekretninama i tiketima; određuje se kroz `ADMIN_EMAILS` na serveru |

### Podaci

| Podatak | Osetljivost |
|---|---|
| Heš lozinke, token za potvrdu, JWT, tajne servera | kritična |
| Privatne poruke; ime i telefon gosta | visoka |
| Email, telefon i grad korisnika | srednja |
| Oglasi i cene | niska, ali je bitna tačnost |

### Ulazne tačke

- **Javne:** `GET /`, `POST /register`, `POST /login`, `GET /verify-email`, `GET` i `POST /accept-access`
- **Uz prijavu:** 25 ruta (`/apartments`, `/bookings`, `/chats`, `/messages`, `/my-chats`, `/group-chats`, `/users`, `/tickets`, `/update-city`, `/send-access-email`)
- **Socket.IO:** povezivanje i `join-chat`
- **Uklonjeno:** `/test-db`, `/test-email`, Socket.IO događaji `send-message` i `join-user`

### Zavisnosti

- **Backend:** express, pg, jsonwebtoken, bcryptjs, socket.io, nodemailer, cors, dotenv. Dodato: helmet, express-rate-limit, zod.
- **Aplikacija:** expo, react-native, expo-router, socket.io-client.
- **Spoljni servisi:** Supabase (baza), Render (server), Gmail (mejlovi), GitHub (kod).

## Dijagram arhitekture

Isprekidani okviri su granice poverenja. Sve što stiže spolja server smatra nepouzdanim.

```mermaid
flowchart LR
  subgraph K["Uređaj korisnika (nepouzdano)"]
    U["Turista / Vlasnik / Radnik / Admin"] --> APP["Expo aplikacija<br/>src/lib/api.ts"]
    MAIL["Mejl korisnika"]
  end

  subgraph R["Render (naš kod)"]
    MW["Helmet, CORS,<br/>ograničenje zahteva"] --> AUTH["Provera JWT-a<br/>i uloga iz baze"]
    AUTH --> VAL["Validacija<br/>i provera vlasništva"]
    VAL --> LOG["Bezbednosni log"]
    WS["Socket.IO<br/>token + članstvo"]
  end

  subgraph S["Spoljni servisi"]
    DB[("Supabase<br/>PostgreSQL")]
    GM["Gmail SMTP"]
  end

  APP -- "HTTPS + Bearer token" --> MW
  APP -- "WSS + token" --> WS
  VAL -- "TLS, parametrizovan SQL" --> DB
  WS --> DB
  VAL -- "TLS" --> GM
  GM --> MAIL
  MAIL -- "potpisan link" --> MW

  style K stroke-dasharray: 6 4
  style R stroke-dasharray: 6 4
  style S stroke-dasharray: 6 4
```

## Korak 2: Registar rizika

Svih deset kategorija je relevantno. Delovi kategorija koji nisu objašnjeni su ispod tabele.

| OWASP | Relevantnost | Mesto u aplikaciji | Scenario | Predlog kontrole | Prioritet |
|---|---|---|---|---|---|
| A01 Broken Access Control | Da | sve rute sem prijave; Socket.IO | Bez prijave se čitaju tuđi chatovi, menjaju i brišu tuđe nekretnine; `userId` iz zahteva se veruje na reč | Obavezan JWT, korisnik samo iz tokena, provera vlasništva i članstva | Visok |
| A02 Security Misconfiguration | Da | `/test-email`, `/test-db`, CORS `*`, zaglavlja | Bilo ko šalje mejlove sa našeg naloga dok ga Gmail ne blokira; greške otkrivaju detalje baze | Ukloniti probne rute, lista dozvoljenih adresa, Helmet, provera konfiguracije pri pokretanju | Visok |
| A03 Software Supply Chain Failures | Da | `package.json`, npm paketi | Ranjiv paket (`cross-spawn`, kritično) izvršava komandu na računaru programera | `npm audit`, lock fajlovi, manje paketa, provera u CI | Srednji |
| A04 Cryptographic Failures | Da | `backend/.env` u javnom repou, JWT, TLS ka bazi | Napadač preuzima lozinku baze sa GitHub-a ili sam potpisuje tokene | Promena tajni, tajna od bar 32 znaka, heširan token za potvrdu, provera sertifikata | Visok |
| A05 Injection | Da | mejl radniku, slike, svi unosi | Kroz `ownerName` se u zvanični mejl ubacuje lažan link | Escape HTML-a, stroga validacija; SQL je već bio parametrizovan i tako ostaje | Srednji |
| A06 Insecure Design | Da | `/accept-access`, `/bookings` | Pristup apartmanu se dobija pogađanjem `apartmentId` i mejla; isti termin se rezerviše dvaput | Potpisana pozivnica sa rokom, provera zauzetosti u transakciji | Visok |
| A07 Authentication Failures | Da | `/login`, `/register` | Neograničeno pogađanje lozinke; prihvata se i lozinka od jednog znaka; po odgovoru se vidi ko ima nalog | Ograničenje pokušaja, pravila za lozinku, isti odgovori, kraći token | Visok |
| A08 Software or Data Integrity Failures | Da | `/bookings`, uloga pri registraciji | Klijent šalje `total_price: 1`, svoj `status` ili `role: "admin"` | Cenu, status, vlasnika i ulogu određuje server | Visok |
| A09 Security Logging and Alerting Failures | Da | ceo backend | Niko ne primećuje pogađanje lozinki; u logu stoje tokeni za potvrdu i mejlovi | Log događaja bez tajni, broj zahteva u svakom odgovoru | Srednji |
| A10 Mishandling of Exceptional Conditions | Da | izmena slika, brisanje, chat | Greška usred izmene obriše stare slike, a nove ne upiše; klijent dobija tekst greške baze | Transakcije, centralna obrada grešaka | Srednji |

### Šta nije primenljivo i zašto

| Oblast | Zašto |
|---|---|
| CSRF | Prijava ide kroz `Authorization` zaglavlje, ne kroz kolačić, pa ga tuđi sajt ne može automatski poslati. Ako se uvedu kolačići, CSRF zaštita postaje obavezna. |
| SSRF (deo A01) | Server ne otvara adrese koje pošalje korisnik. Adrese slika samo čuva, a otvara ih uređaj. |
| Nesigurna deserijalizacija (deo A08) | Koristi se samo JSON, bez pravljenja objekata po tipu iz zahteva. |
| Lažan webhook plaćanja (deo A08) | Aplikacija nema plaćanje ni webhook. Kad se uvede, potpis mora da se proverava. |
| XSS u aplikaciji (deo A05) | React Native `<Text>` ne tumači HTML, a `dangerouslySetInnerHTML` se ne koristi. HTML postoji samo u mejlovima, i tu je escape uveden. |
| Favorites, ocene, radnici, Tech Support | Još nemaju API, pa nema ni šta da se napadne. Pri povezivanju sa bazom moraju dobiti iste provere. |

## Korak 3: Prioriteti

Ocena je uticaj × verovatnoća, svako od 1 do 5.

| # | Rizik | Uticaj | Verovatnoća | Ocena | Zašto |
|---|---|---|---|---|---|
| 1 | Tajne u javnom repou (A04) | 5 | 5 | 25 | Potpun pristup bazi, dovoljan je GitHub |
| 2 | Rute bez provere prijave (A01) | 5 | 5 | 25 | Jedan `curl`, bez ikakvog znanja |
| 3 | Prisluškivanje chata kroz Socket.IO (A01) | 4 | 4 | 16 | Privatne poruke uživo |
| 4 | Pozivnica koja se pogađa (A06) | 4 | 4 | 16 | ID apartmana je bio javan |
| 5 | Neograničeno pogađanje lozinki (A07) | 4 | 4 | 16 | `/users` je davao spisak mejlova |
| 6 | Cena i status sa klijenta (A08) | 4 | 3 | 12 | Netačni poslovni podaci |
| 7 | `/test-email` (A02) | 3 | 4 | 12 | Blokada mejla zaustavlja registracije |
| 8 | HTML u mejlu (A05) | 3 | 3 | 9 | Prevara sa prave adrese |
| 9 | Poluupisani podaci (A10) | 3 | 3 | 9 | Gube se slike i chatovi |
| 10 | Nema loga (A09) | 3 | 3 | 9 | Napad ostaje neprimećen |
| 11 | Ranjivi paketi (A03) | 3 | 2 | 6 | Pogođeni su razvojni alati |

## Koraci 4 i 6: Šta je promenjeno, gde i zašto

`backend/index.js` (1386 linija) podeljen je na module, da bi moglo da se testira bez pokretanja pravog servera. Putanje su od `backend/`, osim gde piše drugačije.

| Kontrola | Gde | Koji rizik smanjuje |
|---|---|---|
| Obavezan JWT; algoritam, izdavač i namena su fiksni; nalog i uloge se pri svakom zahtevu čitaju iz baze | `src/auth.js` | A01, A07 |
| Provera vlasnika pre svake izmene, uz zaključavanje reda | `lockOwnedApartment` u `src/routes/apartments.js` | A01 |
| Provera članstva u chatu; nečlan dobija 404; u privatni chat se ne ulazi bez poziva | `requireMember` u `src/routes/chats.js` | A01 |
| Tiket briše samo autor ili admin | `src/routes/tickets.js` | A01 |
| Socket.IO traži token, a sobu dodeljuje server | `src/sockets.js` | A01 |
| `/users` više ne vraća mejlove | `src/routes/chats.js` | A01, A07 |
| Server se ne pokreće sa praznom ili slabom konfiguracijom; CORS lista; Helmet; bez probnih ruta | `src/config.js`, `src/app.js` | A02 |
| `.env` izbačen iz git-a, dodat `.env.example` | `.gitignore` | A04 |
| Paketi osveženi, nepotrebni uklonjeni (`nodemon`, server paketi u aplikaciji), provera u CI | `package.json`, `.github/workflows/bezbednost.yml` | A03 |
| bcrypt 12; u bazi samo SHA-256 tokena za potvrdu, rok 24 h; provera sertifikata baze uz `DB_SSL_CA` | `src/auth.js`, `src/db.js` | A04 |
| Validacija svakog unosa (tip, dužina, opseg, format) | `src/validation.js` | A05, A06 |
| Escape HTML-a u mejlovima; ime apartmana i vlasnika dolazi iz baze | `src/mailer.js` | A05 |
| Potpisana pozivnica, važi 7 dana, uz potvrdu na dugme | `src/routes/account.js` | A06 |
| Zauzet termin se odbija | `POST /bookings` | A06 |
| Cenu računa server iz sačuvanih cena; `status`, `owner_id` i `user_id` iz zahteva se ignorišu | `src/pricing.js`, rute | A08 |
| Najviše 5 neuspelih prijava za 15 min po nalogu i IP adresi, 30 po IP adresi; ograničene registracije i pozivnice | `src/rateLimits.js` | A07 |
| Lozinka od bar 10 znakova; isti odgovor postojao nalog ili ne; token važi 12 h umesto 7 dana | `src/validation.js`, `src/routes/account.js` | A07 |
| Bezbednosni događaji kao JSON, mejl maskiran, bez tokena i lozinki | `src/audit.js` | A09 |
| Transakcije; klijent dobija opštu poruku i broj zahteva | `src/db.js`, `src/errors.js` | A10 |
| Jedan API klijent koji šalje token i na 401 vraća na početnu | `src/lib/api.ts` (aplikacija) | A01, A07 |

### Primer: provera vlasništva

Pre, bilo ko je mogao da obriše bilo šta:

```js
app.delete("/apartments/:id", async (req, res) => {
  await pool.query("DELETE FROM apartments WHERE id = $1", [req.params.id]);
```

Posle:

```js
router.delete("/apartments/:id", requireAuth, async (req, res) => {
  const { id } = parse(schemas.idParam, req.params);
  await withTransaction(pool, async (client) => {
    await lockOwnedApartment(client, id, req.user); // 404 ili 403
```

### Promene u ponašanju

- Korisnik koristi ulogu sa kojom se registrovao. Ranije je na početnom ekranu mogao da izabere bilo koju. Dodatna uloga se dodaje u tabelu `user_roles`.
- Admin ekran više ne zavisi od mejla upisanog u aplikaciji, već od `ADMIN_EMAILS` na serveru.
- Linkovi za potvrdu i pozivnice poslati pre izmene više ne važe. Ko nije potvrdio nalog, registruje se ponovo sa istim mejlom.
- Cena boravka se računa iz unetih cena, a ne uvek kao 50 € po noći.
- Dugme „Pošalji poruku“ kod turiste sada radi. Ranije je server odbijao taj zahtev.

## Korak 5: Testiranje

**Preduslov:** Node.js 22+ i `npm ci` u folderu `backend`. **Pokretanje:** `npm test`.
Testovi dižu ceo server nad pravim PostgreSQL-om u memoriji (PGlite). **Rezultat: 40 od 40 prolazi.**

| Test (+ dozvoljeno, − napad) | Očekivano | Stvarno | Fajl |
|---|---|---|---|
| − svih 25 zaštićenih ruta bez prijave | 401 | 401 | `access.test.js` |
| + vlasnik menja i briše svoju nekretninu | 200 | 200 | `access.test.js` |
| − drugi vlasnik, turista i radnik menjaju tuđu | 403, podaci isti | 403, isti | `access.test.js` |
| + član čita chat / − nečlan čita, piše, ulazi, briše | 200 / 404 | 200 / 404 | `access.test.js` |
| − Socket.IO bez tokena i ulazak u tuđu sobu | odbijeno, ništa ne stiže | odbijeno | `access.test.js` |
| + potpisana pozivnica / − stari link i lažan token | 200 / 400 | 200 / 400 | `access.test.js` |
| − JWT: pogrešan ključ, `alg: none`, istekao, druga namena | 401 | 401 | `auth.test.js` |
| − šesta prijava posle 5 pogrešnih, čak i sa tačnom lozinkom | 429 | 429 | `auth.test.js` |
| − registracija sa `role: "admin"` i slabom lozinkom | 400 | 400 | `auth.test.js` |
| − razlika u odgovoru za postojeći i nepostojeći nalog | nema je | nema je | `auth.test.js` |
| − `total_price: 1` u rezervaciji | server upisuje 160 | 160 | `input.test.js` |
| − SQL injection u adresi i tekstu | 400 / sačuvan kao tekst | isto | `input.test.js` |
| − greška usred izmene slika | sve ostaje staro | staro | `input.test.js` |
| − pokretanje sa kratkom tajnom ili CORS `*` | greška | greška | `input.test.js` |
| log beleži napad, bez lozinke, tokena i mejla | da | da | `input.test.js` |

### Isti napadi pre i posle

Stari i novi kod pokrenuti su lokalno nad istim probnim podacima, a napadač nije prijavljen.

| Napad | Pre | Posle |
|---|---|---|
| Spisak svih korisnika i mejlova | 200 | 401 |
| Čitanje tuđeg privatnog chata | 200 | 401 |
| Slanje poruke u tuđe ime | 200 | 401 |
| Promena grada tuđeg naloga | 200 | 401 |
| Dodela pristupa apartmanu samom sebi | 200 | 400 |
| Izmena tuđe nekretnine | 200 | 401 |
| Rezervacija po ceni od 1 € | 201 | 401 |
| Brisanje tuđeg tiketa | 200 | 401 |
| 8 pogrešnih lozinki zaredom | sve dozvoljene | blokada posle pete |
| Prisluškivanje chata kroz Socket.IO | poruka primljena | odbijeno |

### Rezultati alata

| Provera | Pre | Posle |
|---|---|---|
| `npm audit`, backend | 2 srednje | 0 |
| `npm audit`, aplikacija | 1 kritična, 3 srednje | 3 srednje |
| `tsc --noEmit` | 1 greška u `app-tabs.web.tsx` | ista greška, nije vezana za ove izmene |

Tri preostale srednje potiču od `minimatch` u Expo razvojnim alatima. `npm audit fix --force` bi vratio Expo na verziju 52 i pokvario projekat, pa se čeka nova verzija Expo-a.

Ručno je u web verziji provereno: prijava, spisak nekretnina, tiketi, poruka uživo, osvežavanje stranice, odjava i otvaranje `/main` bez prijave.
**Nije provereno:** iOS i Android, upis gosta kroz ekran, slanje pravih mejlova, Supabase baza i Render.

## Preostali rizici i dalje unapređenje

| Rizik | Prioritet | Predlog |
|---|---|---|
| Tajne su i dalje u istoriji javnog repoa | Visok | Promeniti ih odmah; zatim uključiti GitHub secret scanning |
| Supabase može da izlaže tabele kroz svoj REST API ako RLS nije uključen; iz koda se ne vidi | Visok | Uključiti RLS na svim tabelama. Server se povezuje direktno, pa proveriti da njegov nalog i dalje ima pristup |
| Sertifikat baze se ne proverava dok se ne podesi `DB_SSL_CA` | Srednji | Preuzeti CA sertifikat iz Supabase-a i upisati ga na Render |
| `TRUST_PROXY=1` je pretpostavka za Render; pogrešna vrednost kvari ograničenje po IP adresi | Srednji | Posle objave uporediti `ip` u logu sa svojom adresom |
| Nema zaboravljene lozinke ni 2FA | Srednji | Reset kroz jednokratni link, 2FA za admina i vlasnike |
| Token važi do isteka i posle odjave | Srednji | Kratak token uz refresh token koji može da se opozove |
| Na webu je token u `sessionStorage`, dostupan skripti u slučaju XSS-a | Srednji | CSP na web hostingu ili HttpOnly kolačić uz CSRF zaštitu |
| Neko može da započne registraciju sa tuđim mejlom; ako vlasnik mejla potvrdi link, nalog ima napadačevu lozinku | Srednji | Tražiti lozinku i na stranici za potvrdu. Mejl sada upozorava da se link ne otvara |
| Nema upozorenja, log samo stoji na Render-u | Srednji | Slati log u servis koji javlja nagli rast `login_failed` i `access_denied` |
| Brojači pokušaja su u memoriji i nestaju pri restartu | Nizak | Redis, kad bude više instanci |
| Slike se čuvaju kao adrese sa uređaja, bez pravog otpremanja | Nizak | Supabase Storage uz proveru tipa i veličine |
| Svi vlasnici i radnici vide sve tikete; aplikacija ih osvežava svake sekunde | Nizak | Odlučiti ko šta vidi; osvežavanje kroz Socket.IO |
| Šema baze nije u repou; `backend/db/schema.sql` je rekonstruisana za testove | Nizak | Izvesti pravu šemu i uvesti migracije |
| `repomix-output.xml` i dalje stoji u repou | Nizak | Obrisati ga; ne sadrži tajne, ali kvari pretragu |
