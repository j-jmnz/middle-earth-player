// Remind on Discord (accounts/routes-remind.ts): who may be reminded, the answers that reveal nothing of a block or a switched-off setting, the limit that a failed send does not use, the setting and its deletion with the account.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REMIND_GAP_MS, RATES } from "./limits.ts";
import { RoomDesk } from "./room-desk.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
beforeEach(() => {
  kit = makeKit();
  desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
  stubProviders({
    "d-1": { provider: "discord", id: "1000000000000000001", label: "aragorn" },
    "d-2": { provider: "discord", id: "1000000000000000002", label: "gimli" },
    "g-3": { provider: "google", id: "google-sub-3", label: "c@x.example" },
    "d-4": { provider: "discord", id: "1000000000000000004", label: "legolas" },
  });
});
afterEach(() => vi.unstubAllGlobals());

const CODE = `T${"0".repeat(20)}1`;
interface Player {
  token: string;
  publicId: string;
}
async function player(code: string, name: string): Promise<Player> {
  const { token } = await signIn(kit.env, code.startsWith("g") ? "google" : "discord", code);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return { token, publicId };
}
/** The player turns Let players remind me on Discord on: it is off until then. */
const allow = (who: Player) => send(kit.env, "PUT", "/profile/remind", { token: who.token, json: { on: true } });
async function table(seats: Player[], state = "playing"): Promise<void> {
  const outcome = await desk.writeRoom({ code: CODE, state, isPublic: false, announce: false, scenarioId: "a-journey-to-rhosgobel", difficulty: null, hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: false }, engine: 1, seats: seats.map((one) => one.publicId) });
  expect(outcome).toEqual({ ok: true });
}
const remind = (who: Player, room = CODE) => send(kit.env, "POST", "/rooms/remind", { token: who.token, json: { room } });

describe("a reminder", () => {
  it("sends the bot the other seat's Discord id, the scenario, the sender's name and the link, and answers when the next is allowed", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    const before = Date.now();
    const answer = await remind(anna);
    expect(answer.status).toBe(200);
    expect(kit.bot.reminders).toEqual([{ discordId: "1000000000000000002", scenarioId: "a-journey-to-rhosgobel", senderName: "Aragorn", link: `https://web.example/online/${CODE}` }]);
    expect(answer.at("sent")).toBe(true);
    expect(Number(answer.at("nextAt"))).toBeGreaterThanOrEqual(before + REMIND_GAP_MS);
    // The other seat can remind the first at once: the limit is for the sender at the table.
    await allow(anna);
    expect((await remind(gimli)).status).toBe(200);
  });

  it("passes the round and the phase the sender's app names to the bot, and sends none when the request names none", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    expect((await send(kit.env, "POST", "/rooms/remind", { token: anna.token, json: { room: CODE, at: { round: 3, phase: "combat" } } })).status).toBe(200);
    expect(kit.bot.reminders[0]).toEqual({ discordId: "1000000000000000002", scenarioId: "a-journey-to-rhosgobel", senderName: "Aragorn", link: `https://web.example/online/${CODE}`, at: { round: 3, phase: "combat" } });
  });

  it.each([
    ["a null, a text, a list and an empty object", [null, "combat", [], {}]],
    ["a missing key and an extra key", [{ round: 3 }, { phase: "combat" }, { round: 3, phase: "combat", text: "hi" }]],
    ["a round that is not a whole number from 1 to 99", [{ round: 0, phase: "combat" }, { round: 100, phase: "combat" }, { round: 2.5, phase: "combat" }, { round: "3", phase: "combat" }]],
    ["a phase that is not in the list", [{ round: 3, phase: "Combat" }, { round: 3, phase: "<@everyone>" }, { round: 3, phase: "setup" }, { round: 3, phase: "__proto__" }]],
  ])("refuses an at with %s, sends the bot nothing and leaves the limit for a good request", async (_name, bad) => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    for (const at of bad) {
      const answer = await send(kit.env, "POST", "/rooms/remind", { token: anna.token, json: { room: CODE, at } });
      expect([answer.status, answer.at("error")], JSON.stringify(at)).toEqual([400, "bad_request"]);
    }
    expect(kit.bot.reminders).toHaveLength(0);
    expect((await remind(anna)).status).toBe(200);
  });

  it("allows one in ten minutes from a table, with the time of the next, and sends the bot nothing the second time", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    await remind(anna);
    const second = await remind(anna);
    expect(second.status).toBe(429);
    expect(second.at("error")).toBe("remind_too_soon");
    expect(Number(second.at("nextAt"))).toBeGreaterThan(Date.now());
    expect(kit.bot.reminders).toHaveLength(1);
    // After the gap the row is old enough.
    kit.db.sqlite.prepare("UPDATE reminders SET sent_at = sent_at - ?").run(REMIND_GAP_MS + 1);
    expect((await remind(anna)).status).toBe(200);
  });

  it("two taps at once send one message", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    const both = await Promise.all([remind(anna), remind(anna)]);
    expect(both.map((one) => one.status).sort()).toEqual([200, 429]);
    expect(kit.bot.reminders).toHaveLength(1);
  });

  it("is refused for a player who holds no seat, a table with one seat and a closed table", async () => {
    const [anna, gimli, outsider] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli"), await player("d-4", "Legolas")];
    await table([anna]);
    expect((await remind(anna)).status).toBe(403);
    await table([anna, gimli]);
    await allow(gimli);
    expect((await remind(outsider)).status).toBe(403);
    expect((await remind(anna, `U${"0".repeat(20)}1`)).status).toBe(403);
    await table([anna, gimli], "closed");
    expect((await remind(anna)).status).toBe(403);
    expect(kit.bot.reminders).toHaveLength(0);
    expect((await send(kit.env, "POST", "/rooms/remind", { token: anna.token, json: { room: "nope" } })).status).toBe(400);
    expect((await send(kit.env, "POST", "/rooms/remind", { json: { room: CODE } })).status).toBe(401);
  });

  it("is refused for a player who left the switch off, as for a block", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    const answer = await remind(anna);
    expect(answer.json).toEqual({ error: "cannot_remind", message: "This player cannot get reminders." });
    expect(kit.bot.reminders).toHaveLength(0);
  });

  it("is refused for a player with no Discord sign-in, in its own words", async () => {
    const [anna, google] = [await player("d-1", "Aragorn"), await player("g-3", "Samwise")];
    await table([anna, google]);
    await allow(google);
    const answer = await remind(anna);
    expect(answer.status).toBe(409);
    expect(answer.at("error")).toBe("no_discord");
    expect(kit.bot.reminders).toHaveLength(0);
  });

  it("reads the same for a switched-off setting and for a block in either direction, and uses none of the limit", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    expect((await send(kit.env, "PUT", "/profile/remind", { token: gimli.token, json: { on: false } })).at("on")).toBe(false);
    const off = await remind(anna);
    await send(kit.env, "PUT", "/profile/remind", { token: gimli.token, json: { on: true } });
    await send(kit.env, "POST", "/blocks", { token: gimli.token, json: { publicId: anna.publicId } });
    const blockedByTarget = await remind(anna);
    await send(kit.env, "DELETE", `/blocks?id=${anna.publicId}`, { token: gimli.token });
    await send(kit.env, "POST", "/blocks", { token: anna.token, json: { publicId: gimli.publicId } });
    const blockedBySender = await remind(anna);
    for (const answer of [off, blockedByTarget, blockedBySender]) {
      expect(answer.status).toBe(409);
      expect(answer.json).toEqual({ error: "cannot_remind", message: "This player cannot get reminders." });
    }
    expect(kit.bot.reminders).toHaveLength(0);
    expect(kit.db.rows("SELECT * FROM reminders")).toEqual([]);
    await send(kit.env, "DELETE", `/blocks?id=${gimli.publicId}`, { token: anna.token });
    expect((await remind(anna)).status).toBe(200);
  });

  it("gives the limit back when Discord refuses or the bot is down, with its own sentence", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    kit.bot.remindAnswer = { ok: false, reason: "dms-closed", message: "closed" };
    const closed = await remind(anna);
    expect(closed.status).toBe(409);
    expect(closed.at("error")).toBe("dms_closed");
    expect(kit.db.rows("SELECT * FROM reminders")).toEqual([]);
    kit.bot.down = true;
    expect((await remind(anna)).status).toBe(503);
    kit.bot.down = false;
    kit.bot.remindAnswer = { ok: true };
    expect((await remind(anna)).status).toBe(200);
    // A failure after a sent one restores the earlier time.
    kit.db.sqlite.prepare("UPDATE reminders SET sent_at = sent_at - ?").run(REMIND_GAP_MS + 1);
    const earlier = kit.db.rows<{ sent_at: number }>("SELECT sent_at FROM reminders");
    kit.bot.remindAnswer = { ok: false, reason: "unavailable", message: "x" };
    expect((await remind(anna)).status).toBe(503);
    expect(kit.db.rows("SELECT sent_at FROM reminders")).toEqual(earlier);
  });

  it("counts every tap, so a refused one cannot be repeated without end", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    kit.bot.remindAnswer = { ok: false, reason: "dms-closed", message: "closed" };
    for (let at = 0; at < RATES.remind.max; at += 1) expect((await remind(anna)).status).toBe(409);
    expect((await remind(anna)).status).toBe(429);
  });

  it("is refused when the server has no bot", async () => {
    const bare = makeKit({ BOT: undefined });
    kit = bare;
    desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    expect((await remind(anna)).status).toBe(503);
  });
});

describe("the setting", () => {
  it("is off by default, tells whether the account has a Discord sign-in, and is kept", async () => {
    const [anna, google] = [await player("d-1", "Aragorn"), await player("g-3", "Samwise")];
    expect((await send(kit.env, "GET", "/profile/remind", { token: anna.token })).json).toEqual({ on: false, discord: true });
    expect((await send(kit.env, "GET", "/profile/remind", { token: google.token })).json).toEqual({ on: false, discord: false });
    expect((await send(kit.env, "PUT", "/profile/remind", { token: anna.token, json: { on: true } })).json).toEqual({ on: true, discord: true });
    expect((await send(kit.env, "GET", "/profile/remind", { token: anna.token })).json).toEqual({ on: true, discord: true });
    expect((await send(kit.env, "PUT", "/profile/remind", { token: anna.token, json: { on: "yes" } })).status).toBe(400);
  });

  it("goes with the account, and the reminder rows go with their sender and their room", async () => {
    const [anna, gimli] = [await player("d-1", "Aragorn"), await player("d-2", "Gimli")];
    await table([anna, gimli]);
    await allow(gimli);
    await allow(anna);
    await remind(anna);
    await remind(gimli);
    expect(kit.db.rows("SELECT * FROM reminders")).toHaveLength(2);
    expect((await send(kit.env, "DELETE", "/account", { token: anna.token })).status).toBe(204);
    expect(kit.db.rows("SELECT sender_id FROM reminders")).toHaveLength(1);
    expect(kit.db.rows("SELECT remind_me FROM profiles")).toHaveLength(1);
    expect(await desk.deleteRoom(CODE)).toEqual({ deleted: expect.any(Boolean) });
    expect(kit.db.rows("SELECT * FROM reminders")).toEqual([]);
  });
});
