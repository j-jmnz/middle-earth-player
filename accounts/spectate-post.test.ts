// The Discord post of a game to watch (accounts/spectate-post.ts): posted once when the game of a public table with Spectators and Announce on starts, edited to its end when the game ends or the table closes and
// never deleted for a game (user instruction, 2026-12-16), off without a bot. The one delete is a player's account deletion or a moderator's name reset.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RoomDesk } from "./room-desk.ts";
import { purgeRoomsWithPosts } from "./table-post.ts";
import { FakeBot, makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
let pending: Promise<unknown>[];
let bot: FakeBot;
let host: string;
let guest: string;
beforeEach(async () => {
  bot = new FakeBot();
  kit = makeKit({ BOT: bot });
  pending = [];
  desk = new RoomDesk({ waitUntil: (work: Promise<unknown>) => void pending.push(work) } as never, kit.env);
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "a@x.example" }, "g-2": { provider: "google", id: "google-sub-2", label: "b@x.example" } });
  host = await player("g-1", "Bree-Anna");
  guest = await player("g-2", "Gimli");
});
afterEach(() => vi.unstubAllGlobals());

const CODE = `T${"0".repeat(20)}1`;
async function player(provider: string, name: string): Promise<string> {
  const { token } = await signIn(kit.env, "google", provider);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return publicId;
}
const write = async (row: Record<string, unknown>) => {
  const outcome = await desk.writeRoom({ code: CODE, state: "playing", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27, ...row });
  await Promise.all(pending);
  return outcome;
};

const row = () => kit.db.rows("SELECT state, post_state, post_view, post_message_id, spectate_state, spectate_view, spectate_channel_id, spectate_message_id FROM rooms");
const ids = (state: number, view: string | null) => ({ spectate_state: state, spectate_view: view });
const states = () => bot.spectateEdits.map((edit) => edit.state);
const spectate = () => bot.removed.filter((post) => post.channelId === "spectate");

describe("the post of a game to watch", () => {
  it("posts once with the scenario, difficulty, both names and the table's link, and keeps where it is", async () => {
    await write({ state: "open", seats: [host] });
    await write({ state: "full" });
    expect(bot.spectates).toEqual([]);
    await write({});
    expect(bot.spectates).toEqual([{ scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", names: ["Bree-Anna", "Gimli"], link: `https://web.example/online/${CODE}` }]);
    expect(row()[0]).toMatchObject({ ...ids(1, "playing"), spectate_channel_id: "spectate", spectate_message_id: "spectate-1" });
    await write({ hostConnected: false });
    await write({});
    expect(bot.spectates).toHaveLength(1);
    expect(bot.spectateEdits).toEqual([]);
    expect(bot.removed).toEqual([]);
  });

  it("edits the table's own post to Started as the game starts, and the game has its own post beside it", async () => {
    await write({ state: "open", seats: [host] });
    expect(bot.tables).toHaveLength(1);
    await write({});
    expect(bot.tableEdits.map((edit) => edit.state)).toEqual(["started"]);
    expect(bot.removed).toEqual([]);
    expect(bot.spectates).toHaveLength(1);
    expect(row()[0]).toMatchObject({ post_state: 1, post_view: "started", post_message_id: "table-1", spectate_message_id: "spectate-1" });
  });

  it("edits the post to Over when the game ends, and not twice", async () => {
    await write({});
    await write({ state: "closed" });
    expect(bot.spectateEdits).toEqual([{ channelId: "spectate", messageId: "spectate-1", state: "over", game: bot.spectates[0] }]);
    expect(row()[0]).toMatchObject({ ...ids(2, "over"), spectate_message_id: "spectate-1" });
    await write({ state: "closed" });
    expect(states()).toEqual(["over"]);
    expect(bot.spectates).toHaveLength(1);
    expect(bot.removed).toEqual([]);
  });

  it("edits the post to Closed when Spectators or Announce goes off or the table turns private, and posts no second time when it goes on again", async () => {
    await write({});
    await write({ options: { openHands: false, spectators: false } });
    expect(states()).toEqual(["closed"]);
    expect(row()[0]).toMatchObject(ids(2, "closed"));
    await write({});
    await write({ options: { openHands: false, spectators: false } });
    expect(bot.spectates).toHaveLength(1);
    expect(states()).toEqual(["closed"]);
    for (const [index, off] of [{ announce: false }, { isPublic: false }].entries()) {
      const code = `Q${index}${"0".repeat(19)}1`;
      await write({ code });
      await write({ code, ...off });
    }
    expect(bot.spectates).toHaveLength(3);
    expect(states()).toEqual(["closed", "closed", "closed"]);
    expect(bot.removed).toEqual([]);
  });

  it("edits the post to Over when the row of the table is deleted, and a new table is posted by the same rule", async () => {
    await write({});
    await desk.deleteRoom(CODE);
    expect(bot.spectateEdits).toEqual([{ channelId: "spectate", messageId: "spectate-1", state: "over", game: bot.spectates[0] }]);
    expect(bot.removed).toEqual([]);
    await write({ code: `U${"0".repeat(20)}1` });
    expect(bot.spectates).toHaveLength(2);
  });

  it("posts nothing for a private table, a table with Spectators off, one without Announce or a table that has not started", async () => {
    await write({ isPublic: false });
    await write({ code: `V${"0".repeat(20)}1`, options: { openHands: false, spectators: false } });
    await write({ code: `W${"0".repeat(20)}1`, announce: false });
    await write({ code: `X${"0".repeat(20)}1`, state: "full" });
    expect(bot.spectates).toEqual([]);
  });

  it("tries again after a failed call, and stops for good when the bot has no channel", async () => {
    bot.spectateAnswer = { ok: false, reason: "unavailable", message: "down" };
    await write({});
    expect(row()[0]).toMatchObject(ids(0, null));
    bot.spectateAnswer = null;
    await write({});
    expect(row()[0]).toMatchObject(ids(1, "playing"));
    bot.spectateAnswer = { ok: false, reason: "not-configured", message: "no channel" };
    const other = `Y${"0".repeat(20)}1`;
    await write({ code: other });
    await write({ code: other });
    expect(kit.db.rows(`SELECT spectate_state FROM rooms WHERE code = '${other}'`)).toEqual([{ spectate_state: 2 }]);
    expect(bot.spectates).toHaveLength(3);
  });

  it("edits a post to its end at once when the table closed while the post was being made", async () => {
    const original = bot.postSpectate.bind(bot);
    bot.postSpectate = async (input) => {
      const answer = await original(input);
      await desk.writeRoom({ code: CODE, state: "closed", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
      // The second write's own post work runs to its end here: it finds a post with no ids yet and moves nothing.
      await pending.at(-1);
      return answer;
    };
    await write({});
    expect(states()).toEqual(["over"]);
    expect(bot.removed).toEqual([]);
  });

  it("leaves the row written when the bot is down", async () => {
    bot.down = true;
    expect(await write({})).toEqual({ ok: true });
    expect(kit.db.rows("SELECT state FROM rooms")).toEqual([{ state: "playing" }]);
  });
});

describe("the post of a game to watch when the table changes under it", () => {
  it("is deleted, the one delete, when a player's account is deleted, with the other seat kept", async () => {
    await write({});
    const { token } = await signIn(kit.env, "google", "g-2");
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(spectate()).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
    expect(row()[0]).toMatchObject({ state: "playing", ...ids(2, "playing"), spectate_message_id: null });
  });

  it("is deleted when it was made for a row that is gone, and edited when the row stays", async () => {
    const made = bot.postSpectate.bind(bot);
    bot.postSpectate = async (input) => {
      bot.postSpectate = made;
      kit.db.sqlite.exec("DELETE FROM room_seats; DELETE FROM rooms;");
      return made(input);
    };
    await write({ state: "open", seats: [host] });
    await write({});
    expect(spectate()).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
    expect(states()).toEqual([]);
    bot.postSpectate = async (input) => {
      bot.postSpectate = made;
      kit.db.sqlite.exec(`UPDATE rooms SET spectate_state = 2`);
      return made(input);
    };
    await write({ state: "open", seats: [host] });
    await write({});
    expect(spectate()).toHaveLength(1);
    expect(states()).toEqual(["closed"]);
  });

  it("is deleted when a moderator resets a player's name", async () => {
    await write({ state: "open", seats: [host] });
    await write({});
    const key = "moderation-key";
    kit.env.MODERATION_KEY = key;
    const reset = await send(kit.env, "POST", "/bot/moderate", { json: { action: "resetName", publicId: guest }, headers: { authorization: `Bearer ${key}` } });
    expect(reset.status).toBe(200);
    expect(spectate()).toHaveLength(1);
  });

  it("is edited to Over by the daily purge of a table nothing wrote for a month", async () => {
    await write({});
    kit.db.sqlite.exec("UPDATE rooms SET updated_at = 1");
    await purgeRoomsWithPosts(kit.env, Date.now());
    expect(states()).toEqual(["over"]);
    expect(bot.removed).toEqual([]);
    expect(kit.db.rows("SELECT code FROM rooms")).toEqual([]);
  });

  it("is kept for another edit when the bot fails one, and does nothing more when Discord has no such message", async () => {
    await write({});
    bot.editAnswer = { ok: false, reason: "unavailable", message: "down" };
    await write({ state: "closed" });
    expect(row()[0]).toMatchObject({ ...ids(1, "playing"), spectate_message_id: "spectate-1" });
    bot.editAnswer = { ok: true };
    await write({ state: "closed" });
    expect(row()[0]).toMatchObject({ ...ids(2, "over") });
    const code = `Z${"0".repeat(20)}1`;
    await write({ code });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    bot.editAnswer = { ok: false, reason: "gone", message: "Discord has no such message" };
    await write({ code, state: "closed" });
    expect(kit.db.rows(`SELECT spectate_state, spectate_message_id FROM rooms WHERE code = '${code}'`)).toEqual([{ spectate_state: 2, spectate_message_id: null }]);
    expect(error).toHaveBeenCalled();
    expect(bot.removed).toEqual([]);
  });

  it("keeps the game's post beside a slower write of the table's own post", async () => {
    await write({ state: "open", seats: [host] });
    let release!: () => void;
    const gate = new Promise<void>((done) => (release = done));
    const original = bot.editTable.bind(bot);
    bot.editTable = async (edit) => {
      if (edit.state === "full") await gate;
      return original(edit);
    };
    const full = pending.length;
    await desk.writeRoom({ code: CODE, state: "full", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
    await new Promise((done) => setTimeout(done, 20));
    await desk.writeRoom({ code: CODE, state: "playing", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
    await pending.at(-1);
    expect(row()[0]).toMatchObject({ state: "playing", ...ids(1, "playing"), spectate_message_id: "spectate-1" });
    release();
    await Promise.all(pending.slice(full));
    expect(row()[0]).toMatchObject({ state: "playing", post_view: "started", ...ids(1, "playing"), spectate_message_id: "spectate-1" });
    expect(bot.removed).toEqual([]);
  });
});
