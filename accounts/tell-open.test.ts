// Tell me on Discord when a public table opens (accounts/store-tell.ts, table-tell.ts, routes-tell.ts): the setting, the one message when the table is posted, and every limit: three a day for a player, one for a table,
// never to the host, never across a block, only an account signed in with Discord, never for a private or an unannounced table, a cap of players for one table, and a failure of one player that stops no other.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TELL_CAP, TELL_PER_DAY } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { purgeTells } from "./store-tell.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
let pending: Promise<unknown>[];
beforeEach(() => {
  kit = makeKit();
  pending = [];
  desk = new RoomDesk({ waitUntil: (work: Promise<unknown>) => void pending.push(work) } as never, kit.env);
});
afterEach(() => vi.unstubAllGlobals());

interface Player {
  token: string;
  publicId: string;
  discordId: string | null;
}
let count = 0;
/** A player with a Discord sign-in (or a Google one), a display name and, by default, the switch on. */
async function player(name: string, options: { discord?: boolean; on?: boolean } = {}): Promise<Player> {
  count += 1;
  const discord = options.discord !== false;
  const code = `${discord ? "d" : "g"}-${count}`;
  const id = discord ? `20000000000000${String(1000 + count)}` : `google-sub-${count}`;
  stubProviders({ [code]: { provider: discord ? "discord" : "google", id, label: name.toLowerCase() } });
  const { token } = await signIn(kit.env, discord ? "discord" : "google", code);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  if (options.on !== false) await send(kit.env, "PUT", "/profile/tell", { token, json: { on: true } });
  return { token, publicId, discordId: discord ? id : null };
}
const codeOf = (index: number): string => `T${String(index).padStart(21, "0")}`;
async function open(host: Player, index: number, row: Record<string, unknown> = {}): Promise<void> {
  await desk.writeRoom({ code: codeOf(index), state: "open", isPublic: true, announce: true, seats: [host.publicId], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: false }, engine: 1, ...row });
  await Promise.all(pending);
}
const told = (): string[] => kit.bot.tells.map((tell) => tell.discordId);

describe("the setting", () => {
  it("is off until the player turns it on, and answers whether the account has a Discord sign-in", async () => {
    const gimli = await player("Gimli", { on: false });
    expect((await send(kit.env, "GET", "/profile/tell", { token: gimli.token })).json).toEqual({ on: false, discord: true });
    expect((await send(kit.env, "PUT", "/profile/tell", { token: gimli.token, json: { on: true } })).json).toEqual({ on: true, discord: true });
    const google = await player("Pippin", { discord: false, on: false });
    expect((await send(kit.env, "GET", "/profile/tell", { token: google.token })).json).toEqual({ on: false, discord: false });
    expect((await send(kit.env, "PUT", "/profile/tell", { token: gimli.token, json: { on: "yes" } })).status).toBe(400);
    expect((await send(kit.env, "GET", "/profile/tell")).status).toBe(401);
  });

  it("leaves the reminder's setting and its answer as they were", async () => {
    const gimli = await player("Gimli");
    expect((await send(kit.env, "GET", "/profile/remind", { token: gimli.token })).json).toEqual({ on: false, discord: true });
  });
});

describe("the message", () => {
  it("goes to a player who asked, with the scenario, difficulty, the host's name and the invite link, once for the table", async () => {
    const host = await player("Aragorn", { on: false });
    const gimli = await player("Gimli");
    await open(host, 1);
    expect(kit.bot.tells).toEqual([{ discordId: gimli.discordId, scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostName: "Aragorn", link: `https://web.example/online/${codeOf(1)}` }]);
    // A seat that frees and fills again, and later writes, tell no one again.
    await open(host, 1, { state: "full", seats: [host.publicId, gimli.publicId] });
    await open(host, 1);
    await open(host, 1, { heroes: ["01001"] });
    expect(kit.bot.tells).toHaveLength(1);
  });

  it("is never sent to the host, to a player who left the switch off or to an account with no Discord sign-in", async () => {
    const host = await player("Aragorn");
    await player("Gimli", { on: false });
    const google = await player("Pippin", { discord: false });
    expect(google.discordId).toBeNull();
    await open(host, 1);
    expect(kit.bot.tells).toEqual([]);
  });

  it("is never sent for a private table, a table the host did not announce or a table that waits for no one", async () => {
    const host = await player("Aragorn", { on: false });
    await player("Gimli");
    await open(host, 1, { isPublic: false });
    await open(host, 2, { announce: false });
    await open(host, 3, { hostConnected: false });
    await open(host, 4, { state: "full" });
    expect(kit.bot.tells).toEqual([]);
  });

  it("is never sent across a block, whichever player blocked", async () => {
    const host = await player("Aragorn", { on: false });
    const blocker = await player("Gimli");
    const blocked = await player("Legolas");
    const free = await player("Boromir");
    await send(kit.env, "POST", "/blocks", { token: blocker.token, json: { publicId: host.publicId } });
    await send(kit.env, "POST", "/blocks", { token: host.token, json: { publicId: blocked.publicId } });
    await open(host, 1);
    expect(told()).toEqual([free.discordId]);
  });

  it(`is sent to a player at most ${TELL_PER_DAY} times in a day, and the day's limit gives way after the day`, async () => {
    const host = await player("Aragorn", { on: false });
    const gimli = await player("Gimli");
    for (let index = 1; index <= TELL_PER_DAY + 2; index += 1) await open(host, index);
    expect(told()).toEqual(Array(TELL_PER_DAY).fill(gimli.discordId));
    kit.db.sqlite.exec("UPDATE open_tells SET sent_at = sent_at - 25 * 3600 * 1000");
    // The host is at its five open tables, so another host opens the next one.
    await open(await player("Boromir", { on: false }), 20);
    expect(told()).toHaveLength(TELL_PER_DAY + 1);
    await purgeTells(kit.env.DB, Date.now() + 26 * 3600 * 1000);
    expect(kit.db.rows("SELECT * FROM open_tells")).toEqual([]);
  });

  it("is capped for one table: the player told least recently goes first, then the one who turned the switch on first", async () => {
    const host = await player("Aragorn", { on: false });
    const many: Player[] = [];
    for (let index = 0; index < TELL_CAP + 3; index += 1) many.push(await player(`Walker ${String.fromCharCode(65 + (index % 26))}${index}`));
    // The switch times differ: the first players turned it on first.
    for (const [index, one] of many.entries()) kit.db.sqlite.exec(`UPDATE profiles SET tell_open_at = ${1000 + index} WHERE public_id = '${one.publicId}'`);
    await open(host, 1);
    expect(kit.bot.tells).toHaveLength(TELL_CAP);
    expect(told()).toEqual(many.slice(0, TELL_CAP).map((one) => one.discordId));
    // The next table tells the three left out first (the others were told a moment ago).
    await open(host, 2);
    expect(told().slice(TELL_CAP, TELL_CAP + 3)).toEqual(many.slice(TELL_CAP).map((one) => one.discordId));
  });

  it("goes on with the other players when the message of one fails, and gives the claim back only for a failure that is not the player's", async () => {
    const host = await player("Aragorn", { on: false });
    const closed = await player("Gimli");
    const down = await player("Legolas");
    const fine = await player("Boromir");
    kit.bot.tellAnswer = (id) => (id === closed.discordId ? { ok: false, reason: "dms-closed", message: "closed" } : id === down.discordId ? { ok: false, reason: "unavailable", message: "down" } : { ok: true });
    await open(host, 1);
    expect(told()).toEqual([closed.discordId, down.discordId, fine.discordId]);
    expect(kit.db.rows("SELECT account_id FROM open_tells")).toHaveLength(2);
  });

  it("does not touch the table's post when the bot throws for a player", async () => {
    const host = await player("Aragorn", { on: false });
    await player("Gimli");
    kit.bot.tellOpen = async () => {
      throw new Error("the bot is down");
    };
    await open(host, 1);
    expect(kit.bot.tables).toHaveLength(1);
    expect(kit.db.rows("SELECT post_state FROM rooms")).toEqual([{ post_state: 1 }]);
  });

  it("goes with the player's account when it is deleted", async () => {
    const host = await player("Aragorn", { on: false });
    const gimli = await player("Gimli");
    await open(host, 1);
    expect(kit.db.rows("SELECT * FROM open_tells")).toHaveLength(1);
    expect((await send(kit.env, "DELETE", "/account", { token: gimli.token })).status).toBe(204);
    expect(kit.db.rows("SELECT * FROM open_tells")).toEqual([]);
  });
});
