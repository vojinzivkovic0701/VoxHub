const assert = require("node:assert/strict");
const { after, before, describe, it } = require("node:test");
const { io: connect } = require("socket.io-client");
const { startTestServer } = require("./helpers");

const NO_ID = "00000000-0000-4000-8000-000000000000";

describe("A01: kontrola pristupa", () => {
  let t, owner, rival, tourist, worker, admin;
  before(async () => {
    t = await startTestServer();
    owner = await t.createUser("vlasnik", "vlasnik");
    rival = await t.createUser("rival", "vlasnik");
    tourist = await t.createUser("turista", "turista");
    worker = await t.createUser("radnik", "radnik");
    admin = await t.createUser("admin", "turista");
  });
  after(() => t.stop());

  const createApartment = async (user = owner, extra = {}) =>
    t.request("POST", "/apartments", {
      user,
      body: { name: "Vila", city: "Zlatibor", ...extra },
    });
  const count = async (table, id) =>
    (await t.pool.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id])).rowCount;

  it("- nijedna zaštićena ruta ne radi bez prijave", async () => {
    const routes = [
      ["POST", "/update-city"],
      ["POST", "/send-access-email"],
      ["GET", "/apartments"],
      ["POST", "/apartments"],
      ["PUT", `/apartments/${NO_ID}`],
      ["PATCH", `/apartments/${NO_ID}`],
      ["DELETE", `/apartments/${NO_ID}`],
      ["POST", "/bookings"],
      ["GET", `/my-chats?userId=${owner.id}`],
      ["GET", "/group-chats"],
      ["GET", "/users"],
      ["POST", "/chats"],
      ["GET", `/chats/${NO_ID}/messages`],
      ["POST", `/chats/${NO_ID}/messages`],
      ["POST", `/chats/${NO_ID}/read`],
      ["POST", `/chats/${NO_ID}/accept`],
      ["POST", `/chats/${NO_ID}/decline`],
      ["POST", `/chats/${NO_ID}/join`],
      ["POST", `/chats/${NO_ID}/leave`],
      ["DELETE", `/chats/${NO_ID}`],
      ["PATCH", `/messages/${NO_ID}`],
      ["DELETE", `/messages/${NO_ID}`],
      ["GET", "/tickets"],
      ["POST", "/tickets"],
      ["DELETE", `/tickets/${NO_ID}`],
    ];
    for (const [method, route] of routes) {
      const body = method === "GET" ? undefined : { userId: owner.id };
      const res = await t.request(method, route, { body });
      assert.equal(res.status, 401, `${method} ${route}`);
    }
  });

  it("+ vlasnik menja i briše svoju nekretninu", async () => {
    const { json: apt } = await createApartment();
    const route = `/apartments/${apt.id}`;
    const put = await t.request("PUT", route, {
      user: owner,
      body: { name: "Nova vila", images: ["https://example.test/a.jpg"] },
    });
    assert.equal(put.status, 200);
    assert.equal(put.json.name, "Nova vila");
    assert.equal((await t.request("DELETE", route, { user: owner })).status, 200);
    assert.equal(await count("apartments", apt.id), 0);
  });

  it("- drugi korisnik ne može da promeni ni obriše tuđu nekretninu", async () => {
    const { json: apt } = await createApartment();
    const route = `/apartments/${apt.id}`;
    for (const user of [rival, tourist, worker]) {
      const put = await t.request("PUT", route, {
        user,
        body: { name: "Oteto", owner_id: user.id },
      });
      const patch = await t.request("PATCH", route, {
        user,
        body: { price_rules: { basePrice: 1 } },
      });
      const del = await t.request("DELETE", route, { user });
      assert.deepEqual([put.status, patch.status, del.status], [403, 403, 403]);
    }
    const { rows } = await t.pool.query(
      "SELECT name, price_rules FROM apartments WHERE id = $1",
      [apt.id]
    );
    assert.deepEqual(rows[0], { name: "Vila", price_rules: null });
  });

  it("- turista ne pravi oglas, a owner_id iz zahteva se ignoriše", async () => {
    assert.equal((await createApartment(tourist)).status, 403);
    const res = await createApartment(rival, { owner_id: owner.id });
    assert.equal(res.json.owner_id, rival.id);
  });

  it("+ admin iz ADMIN_EMAILS može da obriše tuđu nekretninu", async () => {
    const { json: apt } = await createApartment();
    const res = await t.request("DELETE", `/apartments/${apt.id}`, {
      user: admin,
    });
    assert.equal(res.status, 200);
  });

  it("- /update-city menja samo prijavljenog korisnika", async () => {
    await t.request("POST", "/update-city", {
      user: rival,
      body: { email: owner.email, city: "Beograd" },
    });
    const { rows } = await t.pool.query(
      "SELECT id, city FROM users WHERE id = ANY($1)",
      [[owner.id, rival.id]]
    );
    const city = Object.fromEntries(rows.map((r) => [r.id, r.city]));
    assert.equal(city[owner.id], null);
    assert.equal(city[rival.id], "Beograd");
  });

  it("- /users ne odaje email adrese", async () => {
    const res = await t.request("GET", "/users", { user: tourist });
    assert.equal(res.status, 200);
    assert.ok(!res.text.includes("@"));
  });

  it("tiketi: autor briše svoj, drugi ne može, turista ih ne vidi", async () => {
    const { json: ticket } = await t.request("POST", "/tickets", {
      user: owner,
      body: { title: "Curi česma", user_id: rival.id },
    });
    assert.equal(ticket.user_id, owner.id);
    const remove = (user) =>
      t.request("DELETE", `/tickets/${ticket.id}`, { user });

    assert.equal((await t.request("GET", "/tickets", { user: worker })).status, 200);
    assert.equal((await t.request("GET", "/tickets", { user: tourist })).status, 403);
    assert.equal((await remove(worker)).status, 403);
    assert.equal((await remove(rival)).status, 403);
    assert.equal(await count("tickets", ticket.id), 1);
    assert.equal((await remove(owner)).status, 200);
  });

  describe("pozivnica radniku", () => {
    const accept = (token) =>
      fetch(`${t.url}/accept-access`, {
        method: "POST",
        body: new URLSearchParams({ token }),
      });
    const accessCount = async (apartmentId) =>
      (
        await t.pool.query(
          "SELECT 1 FROM apartment_access WHERE apartment_id = $1",
          [apartmentId]
        )
      ).rowCount;

    it("+ potpisana pozivnica daje pristup tek posle potvrde", async () => {
      const { json: apt } = await createApartment();
      const sent = await t.request("POST", "/send-access-email", {
        user: owner,
        body: { apartmentId: apt.id, workerEmail: worker.email },
      });
      assert.equal(sent.status, 200);
      const { url } = t.mails.at(-1);
      const token = new URL(url).searchParams.get("token");

      const opened = await t.request("GET", `/accept-access?token=${token}`);
      assert.equal(opened.status, 200);
      assert.equal(await accessCount(apt.id), 0);

      assert.equal((await accept(token)).status, 200);
      assert.equal(await accessCount(apt.id), 1);
    });

    it("- stari link, lažan token i tuđ apartman se odbijaju", async () => {
      const { json: apt } = await createApartment();
      const old = await t.request(
        "GET",
        `/accept-access?apartmentId=${apt.id}&email=${rival.email}`
      );
      assert.equal(old.status, 400);
      assert.equal((await accept(rival.token)).status, 400); // token za prijavu
      const sent = await t.request("POST", "/send-access-email", {
        user: rival,
        body: { apartmentId: apt.id, workerEmail: rival.email },
      });
      assert.equal(sent.status, 403);
      assert.equal(await accessCount(apt.id), 0);
    });
  });

  describe("chat", () => {
    let chatId;
    before(async () => {
      const res = await t.request("POST", "/chats", {
        user: tourist,
        body: { type: "private", otherUserId: owner.id },
      });
      chatId = res.json.id;
      await t.request("POST", `/chats/${chatId}/messages`, {
        user: tourist,
        body: { text: "Tajna poruka" },
      });
    });

    it("+ članovi čitaju i pišu posle prihvatanja", async () => {
      const send = () =>
        t.request("POST", `/chats/${chatId}/messages`, {
          user: owner,
          body: { text: "Zdravo" },
        });
      assert.equal((await send()).status, 403); // još nije prihvatio
      await t.request("POST", `/chats/${chatId}/accept`, { user: owner });
      assert.equal((await send()).status, 200);
      const { json } = await t.request("GET", `/chats/${chatId}/messages`, {
        user: owner,
      });
      assert.deepEqual(json.map((m) => m.text), ["Tajna poruka", "Zdravo"]);
    });

    it("- nečlan ne čita, ne piše, ne ulazi i ne briše privatni chat", async () => {
      const calls = [
        ["GET", "messages"],
        ["POST", "messages", { text: "upad", senderId: owner.id }],
        ["POST", "join", { userId: rival.id }],
        ["POST", "leave", { userId: owner.id }],
        ["POST", "decline", { userId: owner.id }],
        ["POST", "accept", { userId: owner.id }],
        ["DELETE", "", { userId: owner.id }],
      ];
      for (const [method, action, body] of calls) {
        const route = `/chats/${chatId}${action && `/${action}`}`;
        const res = await t.request(method, route, { user: rival, body });
        assert.equal(res.status, 404, `${method} ${route}`);
        assert.ok(!res.text.includes("Tajna"));
      }
      const { rowCount } = await t.pool.query(
        "SELECT 1 FROM chat_members WHERE chat_id = $1",
        [chatId]
      );
      assert.equal(rowCount, 2);
    });

    it("- lažan userId ne menja tuđu poruku niti otvara tuđu listu", async () => {
      const { json } = await t.request("GET", `/chats/${chatId}/messages`, {
        user: tourist,
      });
      const mine = json.find((m) => m.sender_id === tourist.id);
      for (const method of ["PATCH", "DELETE"]) {
        const res = await t.request(method, `/messages/${mine.id}`, {
          user: rival,
          body: { userId: tourist.id, text: "izmenjeno" },
        });
        assert.equal(res.status, 404);
      }
      const list = await t.request("GET", `/my-chats?userId=${tourist.id}`, {
        user: worker,
      });
      assert.deepEqual(list.json, []);
    });

    describe("Socket.IO", () => {
      const sockets = [];
      const open = (token) => {
        const socket = connect(t.url, {
          auth: { token },
          transports: ["websocket"],
          reconnection: false,
          forceNew: true,
        });
        sockets.push(socket);
        return new Promise((resolve, reject) => {
          socket.on("connect", () => resolve(socket));
          socket.on("connect_error", reject);
        });
      };
      after(() => sockets.forEach((s) => s.disconnect()));

      it("- veza bez važećeg tokena se odbija", async () => {
        await assert.rejects(open(undefined), /unauthorized/);
        await assert.rejects(open("abc"), /unauthorized/);
      });

      it("član prima poruke, a nečlan ni kad traži tuđu sobu", async () => {
        const member = await open(owner.token);
        const spy = await open(rival.token);
        const leaked = [];
        spy.onAny((event) => leaked.push(event));
        spy.emit("join-user", owner.id);
        spy.emit("send-message", { chatId, text: "lažna" });

        const joined = await member.emitWithAck("join-chat", chatId);
        const denied = await spy.emitWithAck("join-chat", chatId);
        assert.deepEqual([joined.ok, denied.ok], [true, false]);

        const received = new Promise((r) => member.once("new-message", r));
        await t.request("POST", `/chats/${chatId}/messages`, {
          user: tourist,
          body: { text: "Uživo" },
        });
        assert.equal((await received).text, "Uživo");
        await spy.emitWithAck("join-chat", chatId); // obrađeno sve pre ovoga
        assert.deepEqual(leaked, []);
      });
    });
  });
});
