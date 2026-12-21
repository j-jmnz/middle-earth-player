// The public list, Block and the invite preview (accounts/routes-lobby.ts, routes-blocks.ts, store-lobby.ts, store-blocks.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JUST_FILLED_MS, MAX_BLOCKS, RATES } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
beforeEach(() => {
  kit = makeKit();
  desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "a@x.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "b@x.example" },
    "g-3": { provider: "google", id: "google-sub-3", label: "c@x.example" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const code = (n: number): string => `P${String(n).padStart(21, "0")}`;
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
const table = (host: Player, n: number, extra: Record<string, unknown> = {}) => ({
  code: code(n), state: "open", seats: [host.publicId], isPublic: true, scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true,
  heroes: ["01001", "01002"], threat: 28, options: { openHands: false, spectators: true }, engine: 27, announce: false, ...extra,
});
const listed = async (who: Player) => ((await send(kit.env, "GET", "/rooms/public", { token: who.token })).at("tables") as { code: string; state: string }[]).map((row) => `${row.code.slice(-2)}:${row.state}`);

describe("GET /rooms/public", () => {
  it("needs a session and gives a row only what the list shows", async () => {
    expect((await send(kit.env, "GET", "/rooms/public")).status).toBe(401);
    const host = await player("g-1", "Bree-Anna");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1));
    const answer = await send(kit.env, "GET", "/rooms/public", { token: reader.token });
    expect(answer.at("now")).toBeTypeOf("number");
    expect(answer.at("tables")).toEqual([
      { code: code(1), state: "open", scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", host: { publicId: host.publicId, displayName: "Bree-Anna" }, guest: null, heroes: ["01001", "01002"], threat: 28, options: { openHands: false, spectators: true }, engine: 27, createdAt: expect.any(Number), updatedAt: expect.any(Number) },
    ]);
    expect(answer.text).not.toMatch(/account|email|ticket|google/i);
  });

  it("leaves out private tables, a host who is away, the reader's own tables and closed tables", async () => {
    const host = await player("g-1", "Bree-Anna");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1, { isPublic: false }));
    await desk.writeRoom(table(host, 2, { hostConnected: false }));
    await desk.writeRoom(table(host, 3, { state: "closed" }));
    await desk.writeRoom(table(reader, 4));
    expect(await listed(reader)).toEqual([]);
    await desk.writeRoom(table(host, 2));
    expect(await listed(reader)).toEqual(["02:open"]);
    expect(await listed(host)).toEqual(["04:open"]);
  });

  it("lists a table that filled for a moment, a table in play only with Spectators on, and the longest waiting first", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-3", "Gimli");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1));
    vi.setSystemTime(new Date("2026-12-15T10:01:00Z"));
    await desk.writeRoom(table(host, 2));
    await desk.writeRoom(table(host, 3, { options: { openHands: false, spectators: false } }));
    expect(await listed(reader)).toEqual(["01:open", "02:open", "03:open"]);
    await desk.writeRoom(table(host, 1, { state: "full", seats: [host.publicId, guest.publicId] }));
    await desk.writeRoom(table(host, 3, { state: "playing", seats: [host.publicId, guest.publicId], options: { openHands: false, spectators: false } }));
    expect(await listed(reader)).toEqual(["01:full", "02:open"]);
    const full = (await send(kit.env, "GET", "/rooms/public", { token: reader.token })).at("tables") as { guest: string | null }[];
    expect(full[0]?.guest).toBe("Gimli");
    vi.setSystemTime(Date.now() + JUST_FILLED_MS + 1000);
    expect(await listed(reader)).toEqual(["02:open"]);
    await desk.writeRoom(table(host, 3, { state: "playing", seats: [host.publicId, guest.publicId] }));
    expect(await listed(reader)).toEqual(["02:open", "03:playing"]);
  });

  it("is rate limited", async () => {
    const reader = await player("g-2", "Elrohir");
    const first = await send(kit.env, "GET", "/rooms/public", { token: reader.token });
    expect(first.status).toBe(200);
    kit.db.rows("UPDATE rates SET count = " + RATES.lobby.max + " WHERE key LIKE '%:lobby'");
    const over = await send(kit.env, "GET", "/rooms/public", { token: reader.token });
    expect(over.status).toBe(429);
    expect(over.headers.get("retry-after")).not.toBeNull();
  });
});

describe("Block", () => {
  it("hides the two players' tables from each other and says nothing to the blocked player", async () => {
    const host = await player("g-1", "Bree-Anna");
    const other = await player("g-3", "Grima");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1));
    await desk.writeRoom(table(other, 2));
    expect(await listed(reader)).toEqual(["01:open", "02:open"]);
    expect((await send(kit.env, "POST", "/blocks", { token: reader.token, json: { publicId: other.publicId } })).status).toBe(204);
    expect(await listed(reader)).toEqual(["01:open"]);
    expect(await listed(other)).toEqual(["01:open"]);
    const listing = await send(kit.env, "GET", "/blocks", { token: reader.token });
    expect(listing.at("blocks")).toEqual([{ publicId: other.publicId, displayName: "Grima", blockedAt: expect.any(Number) }]);
    expect(await send(kit.env, "GET", "/blocks", { token: other.token })).toMatchObject({ status: 200 });
    expect((await send(kit.env, "GET", "/blocks", { token: other.token })).at("blocks")).toEqual([]);
    expect((await send(kit.env, "DELETE", `/blocks?id=${other.publicId}`, { token: reader.token })).status).toBe(204);
    expect(await listed(reader)).toEqual(["01:open", "02:open"]);
    expect((await send(kit.env, "DELETE", `/blocks?id=${other.publicId}`, { token: reader.token })).status).toBe(204);
  });

  it("refuses a join ticket of a blocked player with the words of a full table, and lets the blocker go to a link", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Grima");
    await desk.writeRoom(table(host, 1));
    expect((await send(kit.env, "POST", "/rooms/ticket", { token: guest.token, json: { purpose: "join", room: code(1) } })).status).toBe(200);
    await send(kit.env, "POST", "/blocks", { token: host.token, json: { publicId: guest.publicId } });
    const refused = await send(kit.env, "POST", "/rooms/ticket", { token: guest.token, json: { purpose: "join", room: code(1) } });
    expect(refused.status).toBe(409);
    expect(refused.at("error")).toBe("table_full");
    // The player who blocked may follow a link to the other's table.
    await desk.writeRoom(table(guest, 2));
    await send(kit.env, "POST", "/blocks", { token: host.token, json: { publicId: guest.publicId } });
    expect((await send(kit.env, "POST", "/rooms/ticket", { token: host.token, json: { purpose: "join", room: code(2) } })).status).toBe(200);
  });

  it("lets a player who already holds a seat back in after the other player blocked them", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Grima");
    await desk.writeRoom(table(host, 1, { state: "playing", seats: [host.publicId, guest.publicId] }));
    await send(kit.env, "POST", "/blocks", { token: host.token, json: { publicId: guest.publicId } });
    expect((await send(kit.env, "POST", "/rooms/ticket", { token: guest.token, json: { purpose: "join", room: code(1) } })).status).toBe(200);
  });

  it("checks the id, the player and the limit, and goes with either account", async () => {
    const host = await player("g-1", "Bree-Anna");
    const other = await player("g-2", "Grima");
    const post = (token: string, json: unknown) => send(kit.env, "POST", "/blocks", { token, json });
    expect((await post(host.token, { publicId: "short" })).status).toBe(400);
    expect((await post(host.token, { publicId: host.publicId })).status).toBe(400);
    expect((await post(host.token, { publicId: "A".repeat(22) })).status).toBe(404);
    expect((await post(host.token, { publicId: other.publicId })).status).toBe(204);
    expect((await post(host.token, { publicId: other.publicId })).status).toBe(204);
    expect(kit.db.rows("SELECT COUNT(*) AS n FROM blocks")).toEqual([{ n: 1 }]);
    expect((await send(kit.env, "DELETE", "/blocks?id=x", { token: host.token })).status).toBe(400);
    expect(MAX_BLOCKS).toBe(200);
    expect((await send(kit.env, "DELETE", "/account", { token: other.token })).status).toBe(204);
    expect(kit.db.rows("SELECT COUNT(*) AS n FROM blocks")).toEqual([{ n: 0 }]);
  });
});

describe("GET /rooms/preview", () => {
  it("answers the scenario, difficulty, host name and heroes with no sign-in, and nothing else", async () => {
    const host = await player("g-1", "Bree-Anna");
    await desk.writeRoom(table(host, 1, { isPublic: false }));
    const answer = await send(kit.env, "GET", `/rooms/preview?code=${code(1)}`);
    expect(answer.status).toBe(200);
    expect(answer.json).toEqual({ scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostName: "Bree-Anna", heroes: ["01001", "01002"], threat: 28 });
    expect(answer.text).not.toContain(host.publicId);
  });

  it("answers not found for no room, a closed room and a bad code, and is rate limited", async () => {
    const host = await player("g-1", "Bree-Anna");
    expect((await send(kit.env, "GET", `/rooms/preview?code=${code(9)}`)).status).toBe(404);
    expect((await send(kit.env, "GET", "/rooms/preview?code=x")).status).toBe(400);
    await desk.writeRoom(table(host, 1, { state: "closed" }));
    expect((await send(kit.env, "GET", `/rooms/preview?code=${code(1)}`)).status).toBe(404);
    for (let at = 0; at < RATES.previewCode.max; at += 1) await send(kit.env, "GET", `/rooms/preview?code=${code(2)}`);
    const over = await send(kit.env, "GET", `/rooms/preview?code=${code(2)}`);
    expect(over.status).toBe(429);
    expect(over.headers.get("retry-after")).not.toBeNull();
  });

  it("counts each caller by a keyed hash of its address, so one client cannot use up the count of all", async () => {
    kit.env.BAN_KEY = "test-ban-key";
    let n = 100;
    const from = (address: string) => send(kit.env, "GET", `/rooms/preview?code=${code((n += 1))}`, { headers: { "cf-connecting-ip": address } });
    for (let at = 0; at < RATES.previewCaller.max; at += 1) await from("203.0.113.7");
    expect((await from("203.0.113.7")).status).toBe(429);
    // Another caller still reads, and the count of all callers took only the first caller's requests.
    expect((await from("203.0.113.8")).status).toBe(404);
    expect(kit.db.rows<{ key: string }>("SELECT key FROM rates").map((row) => row.key).join()).not.toContain("203.0.113");
  });
});

describe("a house rule table (starting resources)", () => {
  const pick = (answer: { at: (key: string) => unknown }) => (answer.at("tables") as { code: string; startingResources?: number }[]).map((row) => `${row.code.slice(-2)}:${row.startingResources ?? "-"}`);

  it("keeps a table as printed byte for byte the same, with or without the word", async () => {
    const host = await player("g-1", "Bree-Anna");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1));
    const old = await send(kit.env, "GET", "/rooms/public", { token: reader.token });
    const asked = await send(kit.env, "GET", "/rooms/public?resources=1", { token: reader.token });
    expect(JSON.stringify(asked.at("tables"))).toBe(JSON.stringify(old.at("tables")));
    expect(old.text).not.toContain("startingResources");
    expect(asked.text).not.toContain("startingResources");
    const preview = await send(kit.env, "GET", `/rooms/preview?code=${code(1)}&resources=1`);
    expect(preview.text).not.toContain("startingResources");
  });

  it("lists a house rule table with its number for an app that asked, and leaves it out for an app that did not", async () => {
    const host = await player("g-1", "Bree-Anna");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1, { startingResources: 3 }));
    await desk.writeRoom(table(host, 2));
    expect(pick(await send(kit.env, "GET", "/rooms/public?resources=1", { token: reader.token }))).toEqual(["01:3", "02:-"]);
    const old = await send(kit.env, "GET", "/rooms/public", { token: reader.token });
    expect(pick(old)).toEqual(["02:-"]);
    expect(old.text).not.toContain("startingResources");
  });

  it("shows the invite page the number only to an app that asked, and answers the old one the table without it", async () => {
    const host = await player("g-1", "Bree-Anna");
    await desk.writeRoom(table(host, 1, { startingResources: 2 }));
    expect((await send(kit.env, "GET", `/rooms/preview?code=${code(1)}&resources=1`)).at("startingResources")).toBe(2);
    const old = await send(kit.env, "GET", `/rooms/preview?code=${code(1)}`);
    expect(old.status).toBe(200);
    expect(old.text).not.toContain("startingResources");
  });

  it("takes a changed number on a later write and clears it when the row says none", async () => {
    const host = await player("g-1", "Bree-Anna");
    const reader = await player("g-2", "Elrohir");
    await desk.writeRoom(table(host, 1, { startingResources: 2 }));
    await desk.writeRoom(table(host, 1, { startingResources: 3 }));
    expect(pick(await send(kit.env, "GET", "/rooms/public?resources=1", { token: reader.token }))).toEqual(["01:3"]);
    await desk.writeRoom(table(host, 1));
    expect(pick(await send(kit.env, "GET", "/rooms/public?resources=1", { token: reader.token }))).toEqual(["01:-"]);
  });

  it("refuses a row whose number the difficulty does not allow", async () => {
    const host = await player("g-1", "Bree-Anna");
    for (const bad of [{ difficulty: "Normal", startingResources: 0 }, { difficulty: "Normal", startingResources: 4 }, { difficulty: "Normal", startingResources: 1.5 }, { difficulty: "Easy", startingResources: 1 }, { difficulty: "Nightmare", startingResources: 2 }, { difficulty: null, startingResources: 2 }, { startingResources: "2" }]) {
      expect(await desk.writeRoom(table(host, 1, bad)), JSON.stringify(bad)).toEqual({ ok: false, reason: "bad_row" });
    }
    expect(await desk.writeRoom(table(host, 1, { difficulty: "Easy", startingResources: 2 }))).toEqual({ ok: true });
  });
});
