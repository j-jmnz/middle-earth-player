// The Discord post of a public table (accounts/table-post.ts): posted once when the table waits for a player and the host chose to announce it, edited to the table's last state and never deleted for a table (user
// instruction, 2026-12-16), off without a bot. The one delete is the account's deletion.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RoomDesk } from "./room-desk.ts";
import { purgeRoomsWithPosts, retirePostsOf } from "./table-post.ts";
import { FakeBot, makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
let pending: Promise<unknown>[];
let bot: FakeBot;
beforeEach(() => {
  bot = new FakeBot();
  kit = makeKit({ BOT: bot });
  pending = [];
  desk = new RoomDesk({ waitUntil: (work: Promise<unknown>) => void pending.push(work) } as never, kit.env);
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "a@x.example" }, "g-2": { provider: "google", id: "google-sub-2", label: "b@x.example" } });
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
  const outcome = await desk.writeRoom({ code: CODE, state: "open", isPublic: true, announce: true, scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27, ...row });
  await Promise.all(pending);
  return outcome;
};

const row = () => kit.db.rows("SELECT post_state, post_view, post_channel_id, post_message_id FROM rooms");
const states = () => bot.tableEdits.map((edit) => edit.state);
const ROW = { code: CODE, state: "open", isPublic: true, announce: true, scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: true }, engine: 27 };

describe("the post of an open table", () => {
  it("posts once with the scenario, difficulty, host name, Spectators and the invite link, and keeps where it is", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    expect(bot.tables).toEqual([{ scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostName: "Bree-Anna", spectators: true, link: `https://web.example/online/${CODE}` }]);
    expect(row()).toEqual([{ post_state: 1, post_view: "open", post_channel_id: "tables", post_message_id: "table-1" }]);
    await write({ seats: [host], heroes: ["01001"] });
    expect(bot.tables).toHaveLength(1);
    expect(bot.tableEdits).toEqual([]);
  });

  it("carries a house rule number to the bot (the first test holds the call of a table as printed)", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host], startingResources: 2 });
    expect(bot.tables).toEqual([{ scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", startingResources: 2, hostName: "Bree-Anna", spectators: true, link: `https://web.example/online/${CODE}` }]);
  });

  it("edits the post to Full when the table fills, back to open when the seat frees, and makes no second post", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Gimli");
    await write({ seats: [host] });
    await write({ seats: [host, guest], state: "full" });
    expect(bot.tableEdits).toEqual([{ channelId: "tables", messageId: "table-1", state: "full", table: bot.tables[0] }]);
    expect(bot.removed).toEqual([]);
    await write({ seats: [host] });
    expect(states()).toEqual(["full", "open"]);
    expect(bot.tables).toHaveLength(1);
    expect(row()[0]).toMatchObject({ post_state: 1, post_view: "open", post_message_id: "table-1" });
  });

  it("edits the post to Started when the game starts and to Over when it ends, then writes nothing more", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Gimli");
    await write({ seats: [host] });
    await write({ seats: [host, guest], state: "full" });
    await write({ seats: [host, guest], state: "playing" });
    await write({ seats: [host, guest], state: "full" });
    expect(states()).toEqual(["full", "started"]);
    await write({ seats: [host, guest], state: "closed" });
    expect(states()).toEqual(["full", "started", "over"]);
    expect(row()).toEqual([{ post_state: 2, post_view: "over", post_channel_id: "tables", post_message_id: "table-1" }]);
    await write({ seats: [host, guest], state: "closed" });
    await write({ seats: [host], state: "open" });
    expect(states()).toEqual(["full", "started", "over"]);
    expect(bot.removed).toEqual([]);
  });

  it("edits the post to Closed when the host closes an open table, and never posts that table again", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    await write({ seats: [host], state: "closed" });
    expect(states()).toEqual(["closed"]);
    await write({ seats: [host] });
    expect(bot.tables).toHaveLength(1);
    expect(bot.removed).toEqual([]);
  });

  it("edits the post to its last state when the row is deleted: Closed for a table that never started, Over for one that did", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Gimli");
    await write({ seats: [host] });
    await desk.deleteRoom(CODE);
    expect(states()).toEqual(["closed"]);
    const again = `U${"0".repeat(20)}1`;
    await write({ code: again, seats: [host] });
    await write({ code: again, seats: [host, guest], state: "playing" });
    await desk.deleteRoom(again);
    expect(states()).toEqual(["closed", "started", "over"]);
    expect(bot.removed).toEqual([]);
  });

  it("edits the post to Closed when the table turns private or the host takes Announce off", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    await write({ seats: [host], isPublic: false });
    expect(states()).toEqual(["closed"]);
    await write({ code: `V${"0".repeat(20)}1`, seats: [host] });
    await write({ code: `V${"0".repeat(20)}1`, seats: [host], announce: false });
    expect(states()).toEqual(["closed", "closed"]);
  });

  it("posts nothing for a private table, a table the host did not announce, a host who is away or no bot", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host], isPublic: false });
    await write({ code: `V${"0".repeat(20)}1`, seats: [host], announce: false });
    await write({ code: `W${"0".repeat(20)}1`, seats: [host], hostConnected: false });
    expect(bot.tables).toEqual([]);
    const plain = makeKit();
    const quiet = new RoomDesk({ waitUntil: () => undefined } as never, plain.env);
    expect(await quiet.writeRoom({ ...ROW, seats: [host], difficulty: null, options: { openHands: false, spectators: false }, engine: 1 })).toEqual({ ok: false, reason: "unknown_player" });
  });

  it("tries again after a failed call, and stops for good when the bot has no channel", async () => {
    const host = await player("g-1", "Bree-Anna");
    bot.tableAnswer = { ok: false, reason: "unavailable", message: "down" };
    await write({ seats: [host] });
    expect(row()[0]).toMatchObject({ post_state: 0, post_view: null });
    bot.tableAnswer = null;
    await write({ seats: [host] });
    expect(row()[0]).toMatchObject({ post_state: 1 });
    bot.tableAnswer = { ok: false, reason: "not-configured", message: "no channel" };
    const other = `X${"0".repeat(20)}1`;
    await write({ code: other, seats: [host] });
    await write({ code: other, seats: [host] });
    expect(kit.db.rows(`SELECT post_state FROM rooms WHERE code = '${other}'`)).toEqual([{ post_state: 2 }]);
    expect(bot.tables).toHaveLength(3);
  });

  it("edits a post to Full at once when the table filled while the post was being made", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Gimli");
    bot.duringTable = async () => {
      bot.duringTable = null;
      // Only the row is written here (the post of the second write runs after the first call ends).
      await desk.writeRoom({ ...ROW, state: "full", seats: [host, guest] });
    };
    await write({ seats: [host] });
    expect(states()).toEqual(["full"]);
    expect(bot.removed).toEqual([]);
    expect(row()[0]).toMatchObject({ post_state: 1, post_view: "full", post_message_id: "table-1" });
  });

  it("edits a table's post to Closed when the daily purge removes its row, and when an edit is the last one the ids stay with the row", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    kit.db.sqlite.exec("UPDATE rooms SET updated_at = 1");
    await purgeRoomsWithPosts(kit.env, Date.now());
    expect(states()).toEqual(["closed"]);
    expect(bot.removed).toEqual([]);
    expect(kit.db.rows("SELECT code FROM rooms")).toEqual([]);
  });

  it("deletes a post made for a row that is gone, and edits one made for a row that stays", async () => {
    const host = await player("g-1", "Bree-Anna");
    bot.duringTable = async () => {
      bot.duringTable = null;
      // The row goes while the bot makes the post (the account is deleted, the room's row ran out).
      kit.db.sqlite.exec("DELETE FROM room_seats; DELETE FROM rooms;");
    };
    await write({ seats: [host] });
    expect(bot.removed).toEqual([{ channelId: "tables", messageId: "table-1" }]);
    expect(states()).toEqual([]);
    const other = `X${"0".repeat(20)}1`;
    bot.duringTable = async () => {
      bot.duringTable = null;
      kit.db.sqlite.exec(`UPDATE rooms SET post_state = 2 WHERE code = '${other}'`);
    };
    await write({ code: other, seats: [host] });
    expect(bot.removed).toHaveLength(1);
    expect(states()).toEqual(["closed"]);
  });

  it("deletes the post, and only then, when the host's account is deleted", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    await write({ seats: [host], state: "closed" });
    expect(bot.removed).toEqual([]);
    const { token } = await signIn(kit.env, "google", "g-1");
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(bot.removed).toEqual([{ channelId: "tables", messageId: "table-1" }]);
  });

  it("keeps the ids of a post that cannot be deleted, to try again, and edits nothing for a table left with no host name", async () => {
    const host = await player("g-1", "Bree-Anna");
    await write({ seats: [host] });
    bot.failRemove = true;
    await retirePostsOf(kit.env, (kit.db.rows("SELECT account_id FROM room_seats")[0] as { account_id: string }).account_id);
    expect(row()[0]).toMatchObject({ post_state: 1, post_message_id: "table-1" });
    bot.failRemove = false;
    await retirePostsOf(kit.env, (kit.db.rows("SELECT account_id FROM room_seats")[0] as { account_id: string }).account_id);
    expect(row()[0]).toMatchObject({ post_state: 2, post_message_id: null });
    expect(bot.removed).toEqual([{ channelId: "tables", messageId: "table-1" }]);
  });

  it("tries an edit again at the table's next write when the bot fails, and does nothing more when Discord has no such message", async () => {
    const host = await player("g-1", "Bree-Anna");
    const guest = await player("g-2", "Gimli");
    await write({ seats: [host] });
    bot.editAnswer = { ok: false, reason: "unavailable", message: "down" };
    await write({ seats: [host, guest], state: "full" });
    expect(row()[0]).toMatchObject({ post_view: "open", post_state: 1 });
    bot.editAnswer = { ok: true };
    await write({ seats: [host, guest], state: "full" });
    expect(row()[0]).toMatchObject({ post_view: "full" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    bot.editAnswer = { ok: false, reason: "gone", message: "Discord has no such message" };
    await write({ seats: [host, guest], state: "playing" });
    expect(row()).toEqual([{ post_state: 2, post_view: "started", post_channel_id: null, post_message_id: null }]);
    expect(error).toHaveBeenCalled();
    bot.editAnswer = { ok: true };
    const edits = bot.tableEdits.length;
    await write({ seats: [host, guest], state: "closed" });
    expect(bot.tableEdits).toHaveLength(edits);
    expect(bot.removed).toEqual([]);
  });

  it("leaves the row written when the bot is down", async () => {
    const host = await player("g-1", "Bree-Anna");
    bot.down = true;
    expect(await write({ seats: [host] })).toEqual({ ok: true });
    expect(kit.db.rows("SELECT state FROM rooms")).toEqual([{ state: "open" }]);
  });
});
