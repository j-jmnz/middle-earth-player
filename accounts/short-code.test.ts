// A table's short code (accounts/short-code.ts, store-rooms.ts, routes-rooms.ts, migrations/0013_short_codes.sql): made with the open room's row, unique among open rooms, freed when the seat is taken or the room closes, and
// resolved by a signed-in player under the wrong-code limit.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATES } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { makeShortCode, readShortCode, SHORT_CODE_ALPHABET } from "./short-code.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const rows = (sql: string): Record<string, unknown>[] => kit.db.rows(sql);
const code = (n: number): string => `R${String(n).padStart(21, "0")}`;

interface Player {
  token: string;
  publicId: string;
}
async function player(provider: string, name: string): Promise<Player> {
  const { token } = await signIn(kit.env, "google", provider);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return { token, publicId };
}
const room = (host: Player, n: number, extra: Record<string, unknown> = {}) => ({ code: code(n), state: "open", seats: [host.publicId], isPublic: false, scenarioId: "a-knife-in-the-dark", difficulty: "standard", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: false }, engine: 27, announce: false, ...extra });
const shortOf = (n: number): string | null => (rows(`SELECT short_code FROM rooms WHERE code = '${code(n)}'`)[0]?.["short_code"] as string | null | undefined) ?? null;
const resolve = (who: Player, text: unknown) => send(kit.env, "POST", "/rooms/resolve", { token: who.token, json: { code: text } });

describe("makeShortCode and readShortCode", () => {
  it("draws six characters of the alphabet, every one as likely as another", () => {
    expect(makeShortCode()).toMatch(new RegExp(`^[${SHORT_CODE_ALPHABET}]{6}$`));
    // A byte at or over the largest multiple of the alphabet's size is skipped, never folded onto a character.
    const bytes = [255, 250, 240, ...[0, 1, 2, 3, 4, 5].map((n) => n + 24 * 3)];
    expect(makeShortCode(() => Uint8Array.from(bytes))).toBe([...SHORT_CODE_ALPHABET].slice(0, 6).join(""));
  });

  it("reads any letter case with or without a separator, and nothing else", () => {
    expect(readShortCode("k7m · 2qd")).toBe("K7M2QD");
    expect(readShortCode("K7M-2QD")).toBe("K7M2QD");
    for (const text of ["", "K7M2Q", "K7M20D", "K7M2QDD", 5, null, "K".repeat(50)]) expect(readShortCode(text)).toBeNull();
  });
});

describe("the short code of a room", () => {
  it("is made with the open room's row, kept on later writes and shown to the host only", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    const made = shortOf(1);
    expect(made).toMatch(/^[2-9A-Z]{6}$/);
    await desk.writeRoom(room(host, 1, { hostConnected: false }));
    expect(shortOf(1)).toBe(made);
    const hostList = (await send(kit.env, "GET", "/rooms", { token: host.token })).at("rooms") as { shortCode: string | null }[];
    expect(hostList[0]?.shortCode).toBe(made);
    expect(JSON.stringify((await send(kit.env, "GET", "/rooms", { token: guest.token })).json)).not.toContain(String(made));
  });

  it("is freed when the second seat is taken, and a seat that frees again gets a new code", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    await desk.writeRoom(room(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    expect(shortOf(1)).toBeNull();
    const list = (await send(kit.env, "GET", "/rooms", { token: host.token })).at("rooms") as { shortCode: string | null }[];
    expect(list[0]?.shortCode).toBeNull();
    await desk.writeRoom(room(host, 1));
    expect(shortOf(1)).toMatch(/^[2-9A-Z]{6}$/);
  });

  it("is freed when the room closes or its row is deleted, so the next table may hold it", async () => {
    const host = await player("g-1", "Frodo");
    await desk.writeRoom(room(host, 1));
    const first = shortOf(1);
    await desk.writeRoom(room(host, 1, { state: "closed" }));
    expect(shortOf(1)).toBeNull();
    await desk.writeRoom(room(host, 2));
    const second = shortOf(2);
    await desk.deleteRoom(code(2));
    expect(rows("SELECT short_code FROM rooms WHERE short_code IS NOT NULL")).toEqual([]);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
  });

  it("is unique among open rooms: a code another open room holds is drawn again", async () => {
    const host = await player("g-1", "Frodo");
    const other = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    const held = shortOf(1) ?? "";
    // The next two draws give the held code (each character's index, repeated), then a real draw.
    const indexes = [...held].map((character) => SHORT_CODE_ALPHABET.indexOf(character));
    const real = crypto.getRandomValues.bind(crypto) as (array: Uint8Array) => Uint8Array;
    let draws = 0;
    vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint8Array) => {
      draws += 1;
      if (draws <= 2) {
        array.set(indexes.concat(indexes));
        return array;
      }
      return real(array);
    }) as never);
    await desk.writeRoom(room(other, 2));
    const second = shortOf(2);
    expect(draws).toBeGreaterThanOrEqual(3);
    expect(second).toMatch(/^[2-9A-Z]{6}$/);
    expect(second).not.toBe(held);
  });

  it("gives a code to a closed room's first write none and holds only the room's identity otherwise", async () => {
    const host = await player("g-1", "Frodo");
    await desk.writeRoom(room(host, 1, { state: "closed" }));
    expect(shortOf(1)).toBeNull();
    expect(rows("SELECT name FROM pragma_table_info('rooms')").map((column) => column["name"])).toContain("short_code");
  });
});

describe("POST /rooms/resolve", () => {
  it("needs a session and a short code", async () => {
    expect((await send(kit.env, "POST", "/rooms/resolve", { json: { code: "K7M2QD" } })).status).toBe(401);
    const who = await player("g-1", "Frodo");
    for (const body of [undefined, {}, { code: 5 }, { code: "K7M20D" }, { code: code(1) }]) expect((await send(kit.env, "POST", "/rooms/resolve", { token: who.token, json: body })).status, JSON.stringify(body)).toBe(400);
    expect((await send(kit.env, "GET", "/rooms/resolve", { token: who.token })).status).toBe(405);
  });

  it("answers the long code of the open table, in any letter case and with or without the separator", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    const short = shortOf(1) ?? "";
    for (const text of [short, short.toLowerCase(), `${short.slice(0, 3)} · ${short.slice(3)}`, `${short.slice(0, 3)}-${short.slice(3).toLowerCase()}`]) {
      const reply = await resolve(guest, text);
      expect(reply.status, text).toBe(200);
      expect(reply.at("room")).toBe(code(1));
    }
    // The answer is only the code the player then asks a join ticket for: nothing else of the table.
    expect(Object.keys((await resolve(guest, short)).json as object)).toEqual(["room"]);
  });

  it("answers not_found for a code no open table holds, a full table included", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    const short = shortOf(1) ?? "";
    await desk.writeRoom(room(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    const reply = await resolve(guest, short);
    expect(reply.status).toBe(404);
    expect(reply.at("error")).toBe("not_found");
  });

  it("counts a wrong code against the wrong-code limit and refuses even a right code once ten were wrong", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 15, 12, 0, 0));
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    const short = shortOf(1) ?? "";
    const wrong = short === "AAAAAA" ? "CCCCCC" : "AAAAAA";
    for (let index = 0; index < RATES.wrongCode.max; index += 1) expect((await resolve(guest, wrong)).status).toBe(404);
    expect(rows("SELECT count FROM rates WHERE key LIKE '%wrongCode'")).toEqual([{ count: RATES.wrongCode.max }]);
    const refused = await resolve(guest, short);
    expect(refused.status).toBe(429);
    expect(refused.at("error")).toBe("rate_limited");
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    // The limit is the one a wrong long code feeds, so a join ticket is refused too, and another player is not.
    expect((await send(kit.env, "POST", "/rooms/ticket", { token: guest.token, json: { purpose: "join", room: code(1) } })).status).toBe(429);
    expect((await resolve(host, short)).status).toBe(200);
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    expect((await resolve(guest, short)).status).toBe(200);
  });

  it("adds a wrong long code's count to the short code's: the two share one limit", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    for (let index = 0; index < RATES.wrongCode.max - 1; index += 1) await desk.recordWrongCode(guest.publicId);
    expect((await resolve(guest, "AAAAAA")).status).toBe(404);
    expect((await resolve(guest, shortOf(1) ?? "")).status).toBe(429);
  });

  it("leaves the block where it is: a blocked guest resolves the code and is then told the table is full", async () => {
    const host = await player("g-1", "Frodo");
    const guest = await player("g-2", "Sam");
    await desk.writeRoom(room(host, 1));
    expect((await send(kit.env, "POST", "/blocks", { token: host.token, json: { publicId: guest.publicId } })).status).toBe(204);
    const reply = await resolve(guest, shortOf(1) ?? "");
    expect(reply.at("room")).toBe(code(1));
    const refused = await send(kit.env, "POST", "/rooms/ticket", { token: guest.token, json: { purpose: "join", room: code(1) } });
    expect(refused.at("error")).toBe("table_full");
  });
});
