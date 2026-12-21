// The room's side of the account server: the ticket route, the list of the player's tables and the `RoomDesk` entrypoint the room server calls (accounts/routes-rooms.ts, accounts/room-desk.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_OPEN_ROOMS, RATES, ROOM_ROW_MS, TICKET_MS } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";
import worker from "./worker.ts";

let kit: Kit;
let desk: RoomDesk;
beforeEach(() => {
  kit = makeKit();
  desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
    "g-3": { provider: "google", id: "google-sub-3", label: "merry@shire.example" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const rows = (sql: string): Record<string, unknown>[] => kit.db.rows(sql);
/** A room code: 22 characters of the base64url set. */
const code = (n: number): string => `R${String(n).padStart(21, "0")}`;

interface Player {
  token: string;
  publicId: string;
}

/** A signed-in player with a display name. */
async function player(provider: string, name: string | null = null): Promise<Player> {
  const { token } = await signIn(kit.env, "google", provider);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  if (name) await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return { token, publicId };
}

const ticket = (who: Player, json: unknown) => send(kit.env, "POST", "/rooms/ticket", { token: who.token, json });
const room = (host: Player, n: number, extra: Record<string, unknown> = {}) => ({ code: code(n), state: "open", seats: [host.publicId], isPublic: false, scenarioId: "a-knife-in-the-dark", difficulty: "standard", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: false }, engine: 27, announce: false, ...extra });

describe("POST /rooms/ticket", () => {
  it("needs a session and a purpose", async () => {
    expect((await send(kit.env, "POST", "/rooms/ticket", { json: { purpose: "open" } })).status).toBe(401);
    const who = await player("g-1", "Frodo");
    for (const body of [undefined, {}, { purpose: "watch" }, { purpose: 1 }, { purpose: "open", room: code(1) }, { purpose: "join" }, { purpose: "join", room: "short" }, { purpose: "join", room: `${code(1).slice(1)}!` }, { purpose: "join", room: "../../etc/passwd" }]) {
      const reply = await ticket(who, body);
      expect(reply.status, JSON.stringify(body)).toBe(400);
    }
    expect((await send(kit.env, "GET", "/rooms/ticket", { token: who.token })).status).toBe(405);
  });

  it("refuses with no_name until a display name is set, then answers", async () => {
    const who = await player("g-1");
    const refused = await ticket(who, { purpose: "open" });
    expect(refused.status).toBe(409);
    expect(refused.at("error")).toBe("no_name");
    expect((await ticket(who, { purpose: "join", room: code(1) })).at("error")).toBe("no_name");
    await send(kit.env, "PUT", "/profile/name", { token: who.token, json: { name: "Frodo" } });
    const made = await ticket(who, { purpose: "open" });
    expect(made.status).toBe(200);
    expect(made.at("expiresAt")).toBeGreaterThan(Date.now());
    expect(made.at("expiresAt")).toBeLessThanOrEqual(Date.now() + TICKET_MS);
  });

  it("answers a random one-use value that the table keeps only as a hash", async () => {
    const who = await player("g-1", "Frodo");
    const first = String((await ticket(who, { purpose: "open" })).at("ticket"));
    const second = String((await ticket(who, { purpose: "join", room: code(1) })).at("ticket"));
    expect(first).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(first).not.toBe(second);
    const dump = kit.db.dump();
    expect(dump).not.toContain(first);
    expect(dump).not.toContain(second);
    expect(rows("SELECT ticket_hash FROM room_tickets").every((row) => /^[0-9a-f]{64}$/.test(String(row["ticket_hash"])))).toBe(true);
  });

  it("holds one live ticket for each purpose and room: a new one replaces the earlier", async () => {
    const who = await player("g-1", "Frodo");
    const first = String((await ticket(who, { purpose: "open" })).at("ticket"));
    const second = String((await ticket(who, { purpose: "open" })).at("ticket"));
    expect(await desk.redeemTicket(first)).toEqual({ ok: false, reason: "invalid" });
    expect((await desk.redeemTicket(second)).ok).toBe(true);
    await ticket(who, { purpose: "join", room: code(1) });
    await ticket(who, { purpose: "join", room: code(2) });
    expect(rows("SELECT * FROM room_tickets")).toHaveLength(2);
  });

  it("refuses a ticket that opens a room when the player hosts five tables that are not closed", async () => {
    const who = await player("g-1", "Frodo");
    for (let n = 1; n <= MAX_OPEN_ROOMS; n++) expect(await desk.writeRoom(room(who, n))).toEqual({ ok: true });
    const refused = await ticket(who, { purpose: "open" });
    expect(refused.status).toBe(409);
    expect(refused.at("error")).toBe("room_limit");
    // A join is no new table, and a closed table is no longer counted.
    expect((await ticket(who, { purpose: "join", room: code(40) })).status).toBe(200);
    await desk.writeRoom(room(who, 1, { state: "closed" }));
    expect((await ticket(who, { purpose: "open" })).status).toBe(200);
  });

  it("does not count a table the player only sits at as a guest", async () => {
    const host = await player("g-2", "Sam");
    const guest = await player("g-1", "Frodo");
    for (let n = 1; n <= 6; n++) {
      await desk.writeRoom(room(host, n, { state: n <= MAX_OPEN_ROOMS ? "open" : "closed", seats: [host.publicId, guest.publicId] }));
    }
    expect((await ticket(guest, { purpose: "open" })).status).toBe(200);
  });

  it("allows twenty tickets that open a room in a day, then answers 429 with the time left, and a join is not counted", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 15, 12, 0, 0));
    const who = await player("g-1", "Frodo");
    for (let i = 0; i < RATES.opened.max; i++) expect((await ticket(who, { purpose: "open" })).status, String(i)).toBe(200);
    const refused = await ticket(who, { purpose: "open" });
    expect(refused.status).toBe(429);
    expect(refused.at("error")).toBe("rate_limited");
    expect(Number(refused.headers.get("retry-after"))).toBe(12 * 3600);
    expect((await ticket(who, { purpose: "join", room: code(1) })).status).toBe(200);
    vi.setSystemTime(Date.UTC(2026, 11, 16, 0, 0, 1));
    expect((await ticket(who, { purpose: "open" })).status).toBe(200);
  });

  it("refuses a join ticket after ten wrong room codes in ten minutes, and allows it again when the window ends", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 15, 12, 0, 0));
    const who = await player("g-1", "Frodo");
    for (let i = 1; i < RATES.wrongCode.max; i++) expect(await desk.recordWrongCode(who.publicId)).toEqual({ ok: true, limited: false });
    // Nine are within the limit: a join ticket still works. The tenth is the last one.
    expect((await ticket(who, { purpose: "join", room: code(1) })).status).toBe(200);
    expect(await desk.recordWrongCode(who.publicId)).toEqual({ ok: true, limited: true });
    expect(await desk.recordWrongCode(who.publicId)).toEqual({ ok: true, limited: true });
    const refused = await ticket(who, { purpose: "join", room: code(1) });
    expect(refused.at("error")).toBe("rate_limited");
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    // An open ticket does not read the wrong codes.
    expect((await ticket(who, { purpose: "open" })).status).toBe(200);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    expect((await ticket(who, { purpose: "join", room: code(1) })).status).toBe(200);
  });

  it("counts a wrong code for no one when the public id is unknown, and for the account behind a public id otherwise", async () => {
    const who = await player("g-1", "Frodo");
    expect(await desk.recordWrongCode("A".repeat(22))).toEqual({ ok: false, limited: false });
    expect(await desk.recordWrongCode(5 as unknown as string)).toEqual({ ok: false, limited: false });
    expect(rows("SELECT * FROM rates WHERE key LIKE '%wrongCode'")).toHaveLength(0);
    await desk.recordWrongCode(who.publicId);
    expect(rows("SELECT count FROM rates WHERE key LIKE '%wrongCode'")).toEqual([{ count: 1 }]);
  });

  it("is limited for each account", async () => {
    const who = await player("g-1", "Frodo");
    for (let i = 0; i < RATES.ticket.max; i++) await ticket(who, { purpose: "join", room: code(1) });
    expect((await ticket(who, { purpose: "join", room: code(1) })).status).toBe(429);
  });
});

describe("RoomDesk.redeemTicket", () => {
  it("answers the public id, the display name, the purpose and the room, and never the account id", async () => {
    const who = await player("g-1", "Frodo");
    const open = await desk.redeemTicket(String((await ticket(who, { purpose: "open" })).at("ticket")));
    expect(open).toEqual({ ok: true, publicId: who.publicId, displayName: "Frodo", purpose: "open", room: null, chat: { accepted: false, ban: null, blocked: [] } });
    const join = await desk.redeemTicket(String((await ticket(who, { purpose: "join", room: code(7) })).at("ticket")));
    expect(join).toEqual({ ok: true, publicId: who.publicId, displayName: "Frodo", purpose: "join", room: code(7), chat: { accepted: false, ban: null, blocked: [] } });
    const accountId = String(rows("SELECT id FROM accounts")[0]?.["id"]);
    expect(JSON.stringify([open, join])).not.toContain(accountId);
  });

  it("spends the ticket: a second redeem fails", async () => {
    const who = await player("g-1", "Frodo");
    const value = String((await ticket(who, { purpose: "open" })).at("ticket"));
    expect((await desk.redeemTicket(value)).ok).toBe(true);
    expect(await desk.redeemTicket(value)).toEqual({ ok: false, reason: "invalid" });
    expect(rows("SELECT * FROM room_tickets")).toHaveLength(0);
  });

  it("gives one success when two redeems come at once", async () => {
    const who = await player("g-1", "Frodo");
    const value = String((await ticket(who, { purpose: "open" })).at("ticket"));
    const answers = await Promise.all(Array.from({ length: 8 }, () => desk.redeemTicket(value)));
    expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
  });

  it("refuses a ticket after its 60 seconds, and one that was never made", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const who = await player("g-1", "Frodo");
    const value = String((await ticket(who, { purpose: "open" })).at("ticket"));
    vi.setSystemTime(Date.now() + TICKET_MS - 1000);
    const early = String((await ticket(who, { purpose: "join", room: code(1) })).at("ticket"));
    expect((await desk.redeemTicket(early)).ok).toBe(true);
    vi.setSystemTime(Date.now() + 2000);
    expect(await desk.redeemTicket(value)).toEqual({ ok: false, reason: "invalid" });
    for (const bad of ["", "x", "made-up-made-up-made-up-made-up", "a".repeat(500), null, 5, { ticket: value }]) expect(await desk.redeemTicket(bad as string)).toEqual({ ok: false, reason: "invalid" });
  });

  it("is bound to its purpose and room: what it says is what it was made for, and nothing else redeems it", async () => {
    const who = await player("g-1", "Frodo");
    const join = await desk.redeemTicket(String((await ticket(who, { purpose: "join", room: code(3) })).at("ticket")));
    expect(join).toMatchObject({ purpose: "join", room: code(3) });
    const open = await desk.redeemTicket(String((await ticket(who, { purpose: "open" })).at("ticket")));
    expect(open).toMatchObject({ purpose: "open", room: null });
  });

  it("refuses the ticket of an account that was deleted", async () => {
    const who = await player("g-1", "Frodo");
    const value = String((await ticket(who, { purpose: "open" })).at("ticket"));
    await send(kit.env, "DELETE", "/account", { token: who.token });
    expect(await desk.redeemTicket(value)).toEqual({ ok: false, reason: "invalid" });
  });

  it("is not reachable by an HTTP route", async () => {
    for (const route of ["/redeem", "/rooms/redeem", "/rooms/write", "/rooms/delete"]) expect((await send(kit.env, "POST", route, { json: {} })).status).toBe(404);
    expect(typeof worker.fetch).toBe("function");
  });
});

describe("RoomDesk.writeRoom and GET /rooms", () => {
  it("writes a room and lists it to its host with no other player yet", async () => {
    const host = await player("g-1", "Frodo");
    expect(await desk.writeRoom(room(host, 1, { isPublic: true }))).toEqual({ ok: true });
    const list = await send(kit.env, "GET", "/rooms", { token: host.token });
    expect(list.status).toBe(200);
    expect(list.at("rooms")).toEqual([{ code: code(1), state: "open", isPublic: true, scenarioId: "a-knife-in-the-dark", difficulty: "standard", hostConnected: true, updatedAt: expect.any(Number), mySeat: 0, other: null, shortCode: expect.stringMatching(/^[2-9A-Z]{6}$/) }]);
  });

  it("lists a table to both seats, each with the other seat's public id and display name, and never an account id", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    await desk.writeRoom(room(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    const mine = await send(kit.env, "GET", "/rooms", { token: host.token });
    expect(mine.at("rooms.0.other")).toEqual({ seat: 1, publicId: guest.publicId, displayName: "Sam" });
    expect(mine.at("rooms.0.state")).toBe("full");
    const theirs = await send(kit.env, "GET", "/rooms", { token: guest.token });
    expect(theirs.at("rooms.0.mySeat")).toBe(1);
    expect(theirs.at("rooms.0.other")).toEqual({ seat: 0, publicId: host.publicId, displayName: "Frodo" });
    for (const id of rows("SELECT id FROM accounts").map((row) => String(row["id"]))) expect(mine.text + theirs.text).not.toContain(id);
  });

  it("lists only the player's own tables and not a closed one", async () => {
    const host = await player("g-1", "Frodo");
    const other = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    await desk.writeRoom(room(host, 2, { state: "closed" }));
    await desk.writeRoom(room(other, 3));
    expect(((await send(kit.env, "GET", "/rooms", { token: host.token })).at("rooms") as { code: string }[]).map((table) => table.code)).toEqual([code(1)]);
    expect(((await send(kit.env, "GET", "/rooms", { token: other.token })).at("rooms") as { code: string }[]).map((table) => table.code)).toEqual([code(3)]);
    expect((await send(kit.env, "GET", "/rooms")).status).toBe(401);
  });

  it("lists the newest write first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const host = await player("g-1", "Frodo");
    await desk.writeRoom(room(host, 1));
    vi.setSystemTime(Date.now() + 1000);
    await desk.writeRoom(room(host, 2));
    vi.setSystemTime(Date.now() + 1000);
    await desk.writeRoom(room(host, 1, { state: "playing" }));
    expect(((await send(kit.env, "GET", "/rooms", { token: host.token })).at("rooms") as { code: string }[]).map((table) => table.code)).toEqual([code(1), code(2)]);
  });

  it("replaces the row and the seats on a later write, so a guest who leaves frees the seat", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    await desk.writeRoom(room(host, 1, { state: "open", hostConnected: false }));
    expect(rows("SELECT room_code, seat FROM room_seats")).toEqual([{ room_code: code(1), seat: 0 }]);
    expect(rows("SELECT state, host_connected FROM rooms")).toEqual([{ state: "open", host_connected: 0 }]);
    expect((await send(kit.env, "GET", "/rooms", { token: guest.token })).at("rooms")).toEqual([]);
  });

  it("holds nothing but what the lobby shows", async () => {
    expect(rows("SELECT name FROM pragma_table_info('rooms')").map((column) => column["name"]).sort()).toEqual(["announce", "code", "created_at", "difficulty", "engine", "heroes", "host_connected", "is_public", "open_hands", "post_channel_id", "post_message_id", "post_state", "post_view", "scenario_id", "short_code", "spectate_channel_id", "spectate_message_id", "spectate_state", "spectate_view", "spectators", "starting_resources", "state", "threat", "updated_at"]);
    expect(rows("SELECT name FROM pragma_table_info('room_seats')").map((column) => column["name"]).sort()).toEqual(["account_id", "room_code", "seat"]);
  });

  it("refuses a row that is not one, a public id nobody holds and a host that changes", async () => {
    const host = await player("g-1", "Frodo");
    const other = await player("g-2", "Sam");
    const bad = [
      null, "room", [], {}, room(host, 1, { code: "short" }), room(host, 1, { code: `${code(1).slice(1)}/` }), room(host, 1, { state: "paused" }), room(host, 1, { seats: [] }), room(host, 1, { seats: ["a", "b", "c"].map(() => host.publicId) }),
      room(host, 1, { seats: [host.publicId, host.publicId] }), room(host, 1, { seats: ["x"] }), room(host, 1, { isPublic: "yes" }), room(host, 1, { scenarioId: "../x" }), room(host, 1, { scenarioId: 5 }), room(host, 1, { difficulty: "x".repeat(50) }),
      room(host, 1, { hostConnected: 1 }),
    ];
    for (const value of bad) expect(await desk.writeRoom(value), JSON.stringify(value)).toEqual({ ok: false, reason: "bad_row" });
    expect(await desk.writeRoom(room(host, 1, { seats: ["A".repeat(22)] }))).toEqual({ ok: false, reason: "unknown_player" });
    expect(await desk.writeRoom(room(host, 1, { difficulty: null }))).toEqual({ ok: true });
    expect(await desk.writeRoom(room(host, 1, { seats: [other.publicId, host.publicId] }))).toEqual({ ok: false, reason: "host_changed" });
    expect(rows("SELECT * FROM rooms")).toHaveLength(1);
    expect(rows("SELECT account_id FROM room_seats")).toHaveLength(1);
  });

  it("refuses the sixth table a host opens, writes a closed one and counts a table once", async () => {
    const host = await player("g-1", "Frodo");
    for (let n = 1; n <= MAX_OPEN_ROOMS; n++) expect(await desk.writeRoom(room(host, n))).toEqual({ ok: true });
    expect(await desk.writeRoom(room(host, 1, { state: "playing" }))).toEqual({ ok: true });
    expect(await desk.writeRoom(room(host, 6))).toEqual({ ok: false, reason: "too_many_rooms" });
    expect(await desk.writeRoom(room(host, 6, { state: "closed" }))).toEqual({ ok: true });
    expect(rows("SELECT * FROM rooms")).toHaveLength(MAX_OPEN_ROOMS + 1);
  });

  it("is limited for each account on the list", async () => {
    const host = await player("g-1", "Frodo");
    for (let i = 0; i < RATES.rooms.max; i++) await send(kit.env, "GET", "/rooms", { token: host.token });
    expect((await send(kit.env, "GET", "/rooms", { token: host.token })).status).toBe(429);
  });
});

describe("RoomDesk.deleteRoom and the daily run", () => {
  it("deletes a room's row and seats, and says when there was none", async () => {
    const host = await player("g-1", "Frodo");
    await desk.writeRoom(room(host, 1));
    expect(await desk.deleteRoom(code(1))).toEqual({ deleted: true });
    expect(await desk.deleteRoom(code(1))).toEqual({ deleted: false });
    expect(await desk.deleteRoom(5 as unknown as string)).toEqual({ deleted: false });
    expect(rows("SELECT * FROM rooms")).toHaveLength(0);
    expect(rows("SELECT * FROM room_seats")).toHaveLength(0);
  });

  it("deletes expired tickets and rows that nothing wrote for 31 days", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const host = await player("g-1", "Frodo");
    await ticket(host, { purpose: "open" });
    await desk.writeRoom(room(host, 1));
    vi.setSystemTime(Date.now() + ROOM_ROW_MS - 1000);
    await desk.writeRoom(room(host, 2));
    vi.setSystemTime(Date.now() + 2000);
    let run: Promise<unknown> = Promise.resolve();
    await worker.scheduled(null, kit.env, { waitUntil: (promise) => void (run = promise) });
    await run;
    expect(rows("SELECT code FROM rooms")).toEqual([{ code: code(2) }]);
    expect(rows("SELECT room_code FROM room_seats")).toEqual([{ room_code: code(2) }]);
    expect(rows("SELECT * FROM room_tickets")).toHaveLength(0);
  });
});

describe("deleting an account's seats", () => {
  it("deletes a table whose seats are all gone and keeps one that still has a seat", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    const alone = await player("g-3", "Merry");
    await desk.writeRoom(room(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    await desk.writeRoom(room(host, 2));
    await desk.writeRoom(room(alone, 3));
    expect((await send(kit.env, "DELETE", "/account", { token: host.token })).status).toBe(204);
    expect(rows("SELECT code FROM rooms").map((row) => row["code"]).sort()).toEqual([code(1), code(3)]);
    expect(rows("SELECT room_code, seat FROM room_seats").sort((a, b) => String(a["room_code"]).localeCompare(String(b["room_code"])))).toEqual([{ room_code: code(1), seat: 1 }, { room_code: code(3), seat: 0 }]);
    // The guest still sees the table, now with no other seat. A table with no seat is deleted when the guest goes too.
    expect((await send(kit.env, "GET", "/rooms", { token: guest.token })).at("rooms.0.other")).toBeNull();
    await send(kit.env, "DELETE", "/account", { token: guest.token });
    expect(rows("SELECT code FROM rooms")).toEqual([{ code: code(3) }]);
  });
});
