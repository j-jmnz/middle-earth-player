// The Discord post of a game to watch (accounts/spectate-post.ts): posted once when the game of a public table with Spectators and Announce on starts, deleted when the game ends or the table closes, off without a bot.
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

describe("the post of a game to watch", () => {
  it("posts once with the scenario, difficulty, both names and the table's link, and keeps where it is", async () => {
    await write({ state: "open", seats: [host] });
    await write({ state: "full" });
    expect(bot.spectates).toEqual([]);
    await write({});
    expect(bot.spectates).toEqual([{ scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", names: ["Bree-Anna", "Gimli"], link: `https://web.example/online/${CODE}` }]);
    expect(kit.db.rows("SELECT post_state, post_channel_id, post_message_id FROM rooms")).toEqual([{ post_state: 3, post_channel_id: "spectate", post_message_id: "spectate-1" }]);
    await write({ hostConnected: false });
    await write({});
    expect(bot.spectates).toHaveLength(1);
    expect(bot.removed.filter((post) => post.channelId === "spectate")).toEqual([]);
  });

  it("takes down the table's own post as the game starts and posts the game", async () => {
    await write({ state: "open", seats: [host] });
    expect(bot.tables).toHaveLength(1);
    await write({});
    expect(bot.removed).toEqual([{ channelId: "tables", messageId: "table-1" }]);
    expect(bot.spectates).toHaveLength(1);
  });

  it("deletes the post when the game ends, and not twice", async () => {
    await write({});
    await write({ state: "closed" });
    expect(bot.removed).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
    expect(kit.db.rows("SELECT post_state, post_channel_id, post_message_id FROM rooms")).toEqual([{ post_state: 4, post_channel_id: null, post_message_id: null }]);
    await write({ state: "closed" });
    expect(bot.removed).toHaveLength(1);
    expect(bot.spectates).toHaveLength(1);
  });

  it("deletes the post when Spectators or Announce goes off or the table turns private, and posts no second time when it goes on again", async () => {
    await write({});
    await write({ options: { openHands: false, spectators: false } });
    expect(bot.removed).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
    expect(kit.db.rows("SELECT post_state, post_channel_id, post_message_id FROM rooms")).toEqual([{ post_state: 4, post_channel_id: null, post_message_id: null }]);
    await write({});
    await write({ options: { openHands: false, spectators: false } });
    expect(bot.spectates).toHaveLength(1);
    expect(bot.removed).toHaveLength(1);
    for (const [index, off] of [{ announce: false }, { isPublic: false }].entries()) {
      const code = `Q${index}${"0".repeat(19)}1`;
      await write({ code });
      await write({ code, ...off });
    }
    expect(bot.spectates).toHaveLength(3);
    expect(bot.removed.filter((post) => post.channelId === "spectate")).toHaveLength(3);
  });

  it("deletes the post when the row of the table is deleted, and a new table is posted by the same rule", async () => {
    await write({});
    await desk.deleteRoom(CODE);
    expect(bot.removed).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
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
    expect(kit.db.rows("SELECT post_state FROM rooms")).toEqual([{ post_state: 2 }]);
    bot.spectateAnswer = null;
    await write({});
    expect(kit.db.rows("SELECT post_state FROM rooms")).toEqual([{ post_state: 3 }]);
    bot.spectateAnswer = { ok: false, reason: "not-configured", message: "no channel" };
    const other = `Y${"0".repeat(20)}1`;
    await write({ code: other });
    await write({ code: other });
    expect(kit.db.rows(`SELECT post_state FROM rooms WHERE code = '${other}'`)).toEqual([{ post_state: 4 }]);
    expect(bot.spectates).toHaveLength(3);
  });

  it("deletes a post at once when the table closed while the post was being made", async () => {
    const original = bot.postSpectate.bind(bot);
    bot.postSpectate = async (input) => {
      const answer = await original(input);
      await desk.writeRoom({ code: CODE, state: "closed", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
      // The second write's own post work runs to its end here: it finds a post with no ids yet and only moves the state on.
      await pending.at(-1);
      return answer;
    };
    await write({});
    expect(bot.removed).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
  });

  it("leaves the row written when the bot is down", async () => {
    bot.down = true;
    expect(await write({})).toEqual({ ok: true });
    expect(kit.db.rows("SELECT state FROM rooms")).toEqual([{ state: "playing" }]);
  });
});

describe("the post of a game to watch when the table changes under it", () => {
  const spectate = () => bot.removed.filter((post) => post.channelId === "spectate");
  const row = () => kit.db.rows("SELECT state, post_state, post_message_id FROM rooms");

  it("is deleted when a player's account is deleted, with the other seat kept", async () => {
    await write({});
    const { token } = await signIn(kit.env, "google", "g-2");
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(spectate()).toEqual([{ channelId: "spectate", messageId: "spectate-1" }]);
    expect(row()).toEqual([{ state: "playing", post_state: 4, post_message_id: null }]);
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

  it("is deleted by the daily purge of a table nothing wrote for a month", async () => {
    await write({});
    kit.db.sqlite.exec("UPDATE rooms SET updated_at = 1");
    await purgeRoomsWithPosts(kit.env, Date.now());
    expect(spectate()).toHaveLength(1);
    expect(kit.db.rows("SELECT code FROM rooms")).toEqual([]);
  });

  it("is kept when the delete fails, and deleted by the next write", async () => {
    await write({});
    bot.failRemove = true;
    await write({ state: "closed" });
    expect(row()).toEqual([{ state: "closed", post_state: 3, post_message_id: "spectate-1" }]);
    bot.failRemove = false;
    await write({ state: "closed" });
    expect(spectate()).toHaveLength(1);
    expect(row()).toEqual([{ state: "closed", post_state: 4, post_message_id: null }]);
  });

  it("keeps the game's post when a slower write of the table's own post ends after the game started", async () => {
    await write({ state: "open", seats: [host] });
    let release!: () => void;
    const gate = new Promise<void>((done) => (release = done));
    const original = bot.remove.bind(bot);
    bot.remove = async (post) => {
      if (post.channelId === "tables") await gate;
      return original(post);
    };
    const full = pending.length;
    await desk.writeRoom({ code: CODE, state: "full", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
    await new Promise((done) => setTimeout(done, 20));
    await desk.writeRoom({ code: CODE, state: "playing", isPublic: true, announce: true, seats: [host, guest], scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 });
    await pending.at(-1);
    expect(row()).toEqual([{ state: "playing", post_state: 3, post_message_id: "spectate-1" }]);
    release();
    await Promise.all(pending.slice(full));
    expect(row()).toEqual([{ state: "playing", post_state: 3, post_message_id: "spectate-1" }]);
    expect(spectate()).toEqual([]);
  });
});
