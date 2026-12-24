const assert = require("node:assert/strict");
const { after, before, describe, it } = require("node:test");
const { loadConfig } = require("../src/config");
const { templates } = require("../src/mailer");
const { calculateTotal } = require("../src/pricing");
const { startTestServer, TEST_ENV } = require("./helpers");

describe("A05/A06/A08/A10: unos, cena i greške", () => {
  let t, owner, apt;
  const rules = {
    basePrice: 40,
    monthlyPrices: { 6: 60 },
    specialRanges: [{ from: "30.12.2026", to: "02.01.2027", price: "100" }],
  };
  before(async () => {
    t = await startTestServer();
    owner = await t.createUser("vlasnik", "vlasnik");
    apt = (
      await t.request("POST", "/apartments", {
        user: owner,
        body: { name: "Vila", city: "Zlatibor" },
      })
    ).json;
    const res = await t.request("PATCH", `/apartments/${apt.id}`, {
      user: owner,
      body: { price_rules: rules },
    });
    assert.equal(res.status, 200);
  });
  after(() => t.stop());

  const book = (start_date, end_date, extra = {}) =>
    t.request("POST", "/bookings", {
      user: owner,
      body: { apartment_id: apt.id, start_date, end_date, ...extra },
    });

  it("+/- cenu računa server, a poslata cena i status se ignorišu", async () => {
    const res = await book("2027-07-30", "2027-08-02", {
      total_price: 1,
      status: "paid",
    });
    assert.equal(res.status, 201);
    assert.equal(Number(res.json.total_price), 60 + 60 + 40);
    assert.equal(res.json.status, "confirmed");
  });

  it("+ specijalni period važi i preko Nove godine", () => {
    const total = calculateTotal(
      { price_rules: rules },
      "2026-12-29",
      "2027-01-04"
    );
    assert.equal(total, 40 + 4 * 100 + 40);
  });

  it("- zauzet termin se odbija, a nastavak istog dana prolazi", async () => {
    assert.equal((await book("2027-03-10", "2027-03-15")).status, 201);
    assert.equal((await book("2027-03-14", "2027-03-16")).status, 409);
    assert.equal((await book("2027-03-15", "2027-03-16")).status, 201);
  });

  it("- neispravni datumi i brojevi se odbijaju", async () => {
    assert.equal((await book("2027-05-10", "2027-05-10")).status, 400);
    assert.equal((await book("2027-02-30", "2027-03-05")).status, 400);
    assert.equal(
      (await book("2027-05-10", "2027-05-12", { guests_count: -1 })).status,
      400
    );
    const res = await t.request("PATCH", `/apartments/${apt.id}`, {
      user: owner,
      body: { price_rules: { basePrice: -5 } },
    });
    assert.equal(res.status, 400);
  });

  it("- SQL injection: unos ostaje običan tekst", async () => {
    const attack = "'; DROP TABLE tickets; --";
    const inUrl = await t.request(
      "GET",
      `/apartments?owner_id=${encodeURIComponent("' OR 1=1 --")}`,
      { user: owner }
    );
    assert.equal(inUrl.status, 400);
    const created = await t.request("POST", "/tickets", {
      user: owner,
      body: { title: attack },
    });
    assert.equal(created.json.title, attack);
    const list = await t.request("GET", "/tickets", { user: owner });
    assert.equal(list.json[0].title, attack);
  });

  it("- javascript: adresa slike se odbija", async () => {
    const res = await t.request("PUT", `/apartments/${apt.id}`, {
      user: owner,
      body: { images: ["javascript:alert(1)"] },
    });
    assert.equal(res.status, 400);
  });

  it("- HTML u mejlu i nov red u naslovu se neutrališu", () => {
    const mail = templates.accessInvite({
      url: "https://example.test/?a=1&b=2",
      apartmentName: "<img src=x>\r\nBcc: zrtva@example.test",
      ownerName: '<a href="https://zlo.test">Klik</a>',
    });
    assert.ok(!mail.html.includes("<img"));
    assert.ok(!mail.html.includes("zlo.test\">"));
    assert.ok(!/[\r\n]/.test(mail.subject));
  });

  it("- greška usred izmene vraća sve na staro (transakcija)", async () => {
    await t.request("PUT", `/apartments/${apt.id}`, {
      user: owner,
      body: { images: ["https://example.test/stara.jpg"] },
    });
    await t.pool.query(
      `ALTER TABLE apartment_images ADD CONSTRAINT test_greska
       CHECK (image_url NOT LIKE '%kvar%')`
    );
    const res = await t.request("PUT", `/apartments/${apt.id}`, {
      user: owner,
      body: { name: "Pola", images: ["https://example.test/kvar.jpg"] },
    });
    assert.equal(res.status, 500);
    assert.deepEqual(Object.keys(res.json), ["error", "requestId"]);
    assert.ok(!res.text.includes("test_greska")); // detalji baze ne izlaze

    const { rows } = await t.pool.query(
      `SELECT a.name, i.image_url FROM apartments a
       JOIN apartment_images i ON i.apartment_id = a.id WHERE a.id = $1`,
      [apt.id]
    );
    assert.deepEqual(rows, [
      { name: "Vila", image_url: "https://example.test/stara.jpg" },
    ]);
  });

  it("- neispravan i prevelik JSON daju 400 i 413, ne 500", async () => {
    const send = (body) =>
      fetch(`${t.url}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
    assert.equal((await send("{")).status, 400);
    assert.equal(
      (await send(JSON.stringify({ email: "a".repeat(200_000) }))).status,
      413
    );
  });
});

describe("A02: konfiguracija", () => {
  let t;
  before(async () => (t = await startTestServer()));
  after(() => t.stop());

  it("- server se ne pokreće sa slabom ili praznom tajnom", () => {
    const load = (env) => () => loadConfig({ ...TEST_ENV, ...env });
    assert.throws(load({ JWT_SECRET: "kratka" }), /32 znaka/);
    assert.throws(load({ DATABASE_URL: "" }), /DATABASE_URL/);
    assert.throws(load({ CORS_ORIGINS: "*" }), /CORS_ORIGINS/);
    assert.doesNotThrow(load({}));
  });

  it("+/- CORS dozvoljava samo navedenu adresu", async () => {
    const origin = async (value) =>
      (
        await t.request("GET", "/", { headers: { Origin: value } })
      ).headers.get("access-control-allow-origin");
    assert.equal(
      await origin("https://web.example.test"),
      "https://web.example.test"
    );
    assert.equal(await origin("https://zlo.example.test"), null);
  });

  it("+ bezbednosna zaglavlja postoje, X-Powered-By ne", async () => {
    const { headers } = await t.request("GET", "/");
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.ok(headers.get("content-security-policy"));
    assert.ok(headers.get("strict-transport-security"));
    assert.equal(headers.get("x-powered-by"), null);
  });

  it("- probne rute su uklonjene", async () => {
    for (const route of ["/test-db", "/test-email"]) {
      assert.equal((await t.request("GET", route)).status, 404);
    }
  });
});

describe("A09: bezbednosni log", () => {
  let t;
  before(async () => (t = await startTestServer()));
  after(() => t.stop());

  it("beleži neuspelu prijavu i odbijen pristup, bez tajni", async (ctx) => {
    const lines = [];
    ctx.mock.method(console, "log", (line) => lines.push(String(line)));
    const tourist = await t.createUser("turista", "turista");
    await t.request("POST", "/login", {
      body: { email: tourist.email, password: "tajna-lozinka-123" },
    });
    await t.request("GET", "/tickets", { user: tourist });

    const log = lines.join("\n");
    const events = lines.map((l) => JSON.parse(l));
    assert.ok(events.some((e) => e.event === "login_failed"));
    const denied = events.find((e) => e.event === "access_denied");
    assert.equal(denied.userId, tourist.id);
    for (const secret of ["tajna-lozinka-123", tourist.token, tourist.email]) {
      assert.ok(!log.includes(secret));
    }
  });
});
