// Posting a feat to the Discord server: `POST /feats/post`, `DELETE /feats/post` and `GET /feats/posts` (routes-post.ts). The bot's Worker is a fake binding; what it is asked is what the server decided.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATES } from "./limits.ts";
import { postUrl } from "./routes-post.ts";
import worker from "./worker.ts";
import { backup, browse, collect, makeKit, send, signIn, stubProviders, upload, type Kit } from "./test-kit.ts";

let kit: Kit;
let token: string;

beforeEach(async () => {
  kit = makeKit();
  stubProviders({
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
    "d-2": { provider: "discord", id: "discord-id-2", label: "Sam" },
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
  });
  token = (await signIn(kit.env, "discord", "d-1")).token;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const TODAY = new Date();
const earnedOn = { year: TODAY.getFullYear(), month: TODAY.getMonth() + 1, day: TODAY.getDate() };
const game = { scenarioId: "passage-through-mirkwood", seats: [["01001", "01005", "01004"]], difficulty: "Normal", rounds: 9 };
const hunters = { kind: "feat", id: "the-three-hunters", earnedOn, game };
const post = (body: unknown, as: string | null = token) => send(kit.env, "POST", "/feats/post", { ...(as ? { token: as } : {}), json: body });
const remove = (id: string, as: string | null = token) => send(kit.env, "DELETE", `/feats/post?id=${encodeURIComponent(id)}`, as ? { token: as } : {});
const rows = () => kit.db.rows<{ item_id: string; channel_id: string; message_id: string }>("SELECT item_id, channel_id, message_id FROM feat_posts ORDER BY item_id");

describe("POST /feats/post", () => {
  it("posts for a linked member, once, with the ids and no text the app sent", async () => {
    const reply = await post({ ...hunters, name: "Not the feat's name", text: "free words", game: { ...game, name: "extra" } });
    expect(reply.status).toBe(200);
    expect(reply.at("result")).toBe("posted");
    expect(reply.at("post.id")).toBe("the-three-hunters");
    expect(kit.bot.posts).toEqual([{ discordId: "discord-id-1", existing: null, request: { kind: "feat", id: "the-three-hunters", earnedOn, look: "dark", game } }]);
    expect(rows()).toEqual([{ item_id: "the-three-hunters", channel_id: "feats", message_id: "message-1" }]);
    expect(JSON.stringify(kit.bot.posts)).not.toContain("free words");
  });

  it("replaces the earlier post of the same feat: the bot is told where it is and the account keeps one row", async () => {
    await post(hunters);
    const second = await post({ ...hunters, game: { ...game, rounds: 7 } });
    expect(second.at("result")).toBe("replaced");
    expect(kit.bot.posts[1]?.existing).toEqual({ channelId: "feats", messageId: "message-1" });
    expect(rows()).toHaveLength(1);
    expect(((await send(kit.env, "GET", "/feats/posts", { token })).at("posts") as unknown[]).length).toBe(1);
  });

  it("posts a printed achievement with no game, and a feat of many games with no game, whatever the body holds", async () => {
    await post({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn, game });
    await post({ kind: "feat", id: "spider-slayer", earnedOn, game });
    expect(kit.bot.posts.map((one) => [one.request.id, one.request.game])).toEqual([["ered-mithrin.see-no-evil", null], ["spider-slayer", null]]);
    expect(rows().map((row) => row.item_id)).toEqual(["ered-mithrin.see-no-evil", "spider-slayer"]);
  });

  it("passes the house rule number of a game to the bot, and refuses one the difficulty cannot have", async () => {
    await post({ ...hunters, game: { ...game, difficulty: "Easy", startingResources: 3 } });
    expect(kit.bot.posts[0]?.request.game).toEqual({ ...game, difficulty: "Easy", startingResources: 3 });
    for (const bad of [{ difficulty: "Nightmare", startingResources: 2 }, { difficulty: "Easy", startingResources: 1 }, { difficulty: "Normal", startingResources: 0 }, { difficulty: "Normal", startingResources: 4 }, { difficulty: "Normal", startingResources: "2" }, { difficulty: null, startingResources: 1 }]) {
      expect((await post({ ...hunters, game: { ...game, ...bad } })).status).toBe(400);
    }
    expect(kit.bot.posts).toHaveLength(1);
  });

  it("passes the Progression mark of a game to the bot, and refuses any other value of it", async () => {
    await post({ ...hunters, game: { ...game, progression: true } });
    expect(kit.bot.posts[0]?.request.game).toEqual({ ...game, progression: true });
    for (const bad of [false, "p1", 1, null]) expect((await post({ ...hunters, game: { ...game, progression: bad } })).status).toBe(400);
    expect(kit.bot.posts).toHaveLength(1);
  });

  it("posts a feat of one game with no game, and keeps a fan-made hero's code", async () => {
    await post({ kind: "feat", id: "the-three-hunters", earnedOn });
    expect(kit.bot.posts[0]?.request.game).toBeNull();
  });

  it("refuses with no session, and with a session that is not valid, and posts nothing", async () => {
    for (const as of [null, "not-a-token"]) {
      const reply = await post(hunters, as);
      expect(reply.status).toBe(401);
      expect(reply.json).toMatchObject({ result: "refused", reason: "not-signed-in" });
    }
    expect(kit.bot.posts).toHaveLength(0);
  });

  it("refuses an account with no Discord linked, before it asks the bot", async () => {
    const google = (await signIn(kit.env, "google", "g-1")).token;
    const reply = await post(hunters, google);
    expect([reply.status, reply.at("reason")]).toEqual([403, "no-discord"]);
    expect(kit.bot.posts).toHaveLength(0);
    expect(rows()).toHaveLength(0);
  });

  it("refuses a Discord account that is not a member of the server, and keeps no row", async () => {
    kit.bot.answer = () => ({ ok: false, reason: "not-member", message: "no" });
    const reply = await post(hunters);
    expect([reply.status, reply.at("reason")]).toEqual([403, "not-member"]);
    expect(rows()).toHaveLength(0);
  });

  it("says the channel is not set up when the bot says so", async () => {
    kit.bot.answer = () => ({ ok: false, reason: "channel-unset", message: "no channel" });
    const reply = await post(hunters);
    expect([reply.status, reply.at("reason")]).toEqual([503, "channel-unset"]);
    expect(rows()).toHaveLength(0);
  });

  it("says unavailable when the bot is down or the account has no binding, and keeps no row", async () => {
    kit.bot.down = true;
    expect((await post(hunters)).at("reason")).toBe("unavailable");
    const unbound = { ...kit.env };
    delete unbound.BOT;
    expect((await send(unbound, "POST", "/feats/post", { token, json: hunters })).at("reason")).toBe("unavailable");
    expect(rows()).toHaveLength(0);
  });

  it("forwards the look the app chose, and Dark for an app that sends none", async () => {
    await post({ ...hunters, look: "light" });
    expect(kit.bot.posts.at(-1)?.request.look).toBe("light");
    await post({ ...hunters, look: "dark" });
    expect(kit.bot.posts.at(-1)?.request.look).toBe("dark");
    await post({ kind: "feat", id: "the-three-hunters", earnedOn, game });
    expect(kit.bot.posts.at(-1)?.request.look).toBe("dark");
  });

  it("refuses a look that is not Light or Dark, and asks no one", async () => {
    const before = kit.bot.posts.length;
    for (const look of ["Light", "sepia", "", null, 1, ["light"], { look: "light" }]) {
      kit.db.sqlite.exec("DELETE FROM rates");
      const reply = await post({ ...hunters, look });
      expect([reply.status, reply.at("reason")], JSON.stringify(look)).toEqual([400, "bad-request"]);
    }
    expect(kit.bot.posts).toHaveLength(before);
  });

  it("refuses an id it does not know and asks no one", async () => {
    const unknown = [
      { ...hunters, id: "not-a-feat" },
      { ...hunters, kind: "printed" },
      { kind: "printed", id: "the-three-hunters", earnedOn },
      { ...hunters, game: { ...game, scenarioId: "nowhere" } },
      { ...hunters, game: { ...game, seats: [["01001", "99999"]] } },
      { ...hunters, id: "__proto__" },
      { ...hunters, id: "constructor" },
    ];
    for (const body of unknown) {
      // Every request counts toward the hour's 10: the count is cleared so each body is read.
      kit.db.sqlite.exec("DELETE FROM rates");
      const reply = await post(body);
      expect([reply.status, reply.at("reason")], JSON.stringify(body)).toEqual([400, "unknown-id"]);
    }
    expect(kit.bot.posts).toHaveLength(0);
  });

  it("refuses a body that is not a post, and asks no one", async () => {
    const bad: unknown[] = [
      null,
      [],
      { id: "the-three-hunters" },
      { ...hunters, earnedOn: { year: 2026, month: 2, day: 30 } },
      { ...hunters, earnedOn: { year: 2019, month: 1, day: 1 } },
      { ...hunters, earnedOn: { year: TODAY.getFullYear() + 1, month: 6, day: 1 } },
      { ...hunters, earnedOn: "today" },
      { ...hunters, game: { ...game, seats: [] } },
      { ...hunters, game: { ...game, seats: [["01001"], ["01005"], ["01004"]] } },
      { ...hunters, game: { ...game, seats: [[]] } },
      { ...hunters, game: { ...game, difficulty: "Brutal" } },
      { ...hunters, game: { ...game, rounds: -1 } },
      { ...hunters, game: { ...game, rounds: 1.5 } },
      { ...hunters, game: "x" },
    ];
    for (const body of bad) {
      kit.db.sqlite.exec("DELETE FROM rates");
      const reply = await post(body);
      expect([reply.status, reply.at("reason")], JSON.stringify(body)).toEqual([400, "bad-request"]);
    }
    expect(kit.bot.posts).toHaveLength(0);
  });

  it("allows 10 posts an hour for an account and refuses the 11th with the wait", async () => {
    const ids = ["the-road-goes-ever-on", "a-light-in-dark-places", "lone-wanderer", "onward", "the-tale-begins", "swift-arrows", "shield-wall", "not-all-who-wander", "the-blade-reforged", "banner-of-leadership"];
    for (const id of ids) expect((await post({ kind: "feat", id, earnedOn })).status, id).toBe(200);
    expect(RATES.post.max).toBe(10);
    const eleventh = await post({ kind: "feat", id: "edge-of-tactics", earnedOn });
    expect([eleventh.status, eleventh.at("reason")]).toEqual([429, "rate-limited"]);
    expect(Number(eleventh.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(kit.bot.posts).toHaveLength(10);
    // Another account has its own count.
    const sam = (await signIn(kit.env, "discord", "d-2")).token;
    expect((await post(hunters, sam)).status).toBe(200);
  });

  it("answers an unknown method with 405 and the allowed ones", async () => {
    const reply = await send(kit.env, "PUT", "/feats/post", { token });
    expect([reply.status, reply.headers.get("allow")]).toEqual([405, "POST, DELETE"]);
  });
});

describe("DELETE /feats/post", () => {
  it("deletes the message and the row", async () => {
    await post(hunters);
    const reply = await remove("the-three-hunters");
    expect([reply.status, reply.at("result")]).toEqual([200, "removed"]);
    expect(kit.bot.removed).toEqual([{ channelId: "feats", messageId: "message-1" }]);
    expect(rows()).toHaveLength(0);
    expect((await send(kit.env, "GET", "/feats/posts", { token })).json).toEqual({ posts: [] });
  });

  it("is the same answer for a post that is not there, and asks the bot nothing", async () => {
    expect((await remove("the-three-hunters")).at("result")).toBe("removed");
    expect(kit.bot.removed).toHaveLength(0);
  });

  it("does not remove another account's post", async () => {
    await post(hunters);
    const sam = (await signIn(kit.env, "discord", "d-2")).token;
    expect((await remove("the-three-hunters", sam)).at("result")).toBe("removed");
    expect(kit.bot.removed).toHaveLength(0);
    expect(rows()).toHaveLength(1);
    expect((await remove("the-three-hunters", null)).status).toBe(401);
  });

  it("keeps the row when the bot cannot delete the message, so the player can try again", async () => {
    await post(hunters);
    kit.bot.failRemove = true;
    const failed = await remove("the-three-hunters");
    expect([failed.status, failed.at("reason")]).toEqual([503, "unavailable"]);
    kit.bot.down = true;
    expect((await remove("the-three-hunters")).at("reason")).toBe("unavailable");
    expect(rows()).toHaveLength(1);
    kit.bot.down = false;
    kit.bot.failRemove = false;
    expect((await remove("the-three-hunters")).at("result")).toBe("removed");
  });

  it("needs an id and counts toward its own limit", async () => {
    expect((await send(kit.env, "DELETE", "/feats/post", { token })).at("reason")).toBe("bad-request");
    for (let i = 0; i < RATES.unpost.max; i += 1) await remove("onward");
    expect((await remove("onward")).at("reason")).toBe("rate-limited");
  });
});

describe("GET /feats/posts", () => {
  it("lists the account's live posts by id and time, and nothing of Discord", async () => {
    await post(hunters);
    await post({ kind: "printed", id: "ered-mithrin.see-no-evil", earnedOn });
    const reply = await send(kit.env, "GET", "/feats/posts", { token });
    expect((reply.at("posts") as { id: string }[]).map((one) => one.id).sort()).toEqual(["ered-mithrin.see-no-evil", "the-three-hunters"]);
    expect(reply.text).not.toMatch(/message-1|feats"/);
    expect((await send(kit.env, "GET", "/feats/posts")).status).toBe(401);
  });
});

describe("a post and the account", () => {
  it("is deleted with the account: the bot is asked to delete the messages and no row is left", async () => {
    await post(hunters);
    await post({ kind: "feat", id: "onward", earnedOn });
    const sam = (await signIn(kit.env, "discord", "d-2")).token;
    await post(hunters, sam);
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(kit.bot.removed.map((one) => one.messageId).sort()).toEqual(["message-1", "message-2"]);
    expect(rows().map((row) => row.message_id)).toEqual(["message-3"]);
  });

  it("is deleted with the account even when the bot is down", async () => {
    await post(hunters);
    kit.bot.down = true;
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(rows()).toHaveLength(0);
  });

  describe("when two accounts are joined", () => {
    let google: string;
    // A Google account and a Discord account, each with a save; the Google one links Discord and meets the other account.
    beforeEach(async () => {
      google = (await signIn(kit.env, "google", "g-1")).token;
      await upload(kit.env, google, backup("google save"));
      await upload(kit.env, token, backup("discord save"));
    });

    async function join(): Promise<void> {
      const code = String((await send(kit.env, "POST", "/session/link", { token: google })).at("code"));
      const flow = await browse(kit.env, "discord", "d-1", { link: code });
      const answer = await send(kit.env, "POST", "/session", { token: google, json: collect(flow) });
      await send(kit.env, "POST", "/account/join", { token: google, json: { ticket: String(answer.at("ticket")), keep: "mine" } });
    }

    it("moves the other account's posts to this one, so the player can still remove them", async () => {
      await post(hunters);
      await join();
      expect(rows()).toHaveLength(1);
      const posts = await send(kit.env, "GET", "/feats/posts", { token: google });
      expect((posts.at("posts") as { id: string }[]).map((one) => one.id)).toEqual(["the-three-hunters"]);
      expect((await remove("the-three-hunters", google)).at("result")).toBe("removed");
      expect(kit.bot.removed).toEqual([{ channelId: "feats", messageId: "message-1" }]);
    });

    it("keeps this account's post of an item both posted and deletes the other's message", async () => {
      // The Google account has no Discord id yet: its post goes in through the table, as a post made before the other account existed.
      const mine = kit.db.rows<{ account_id: string }>("SELECT account_id FROM identities WHERE provider = 'google'")[0]?.account_id ?? "";
      kit.db.sqlite.exec(`INSERT INTO feat_posts VALUES ('${mine}', 'the-three-hunters', 'feats', 'mine-1', 1)`);
      await post(hunters);
      await join();
      expect(rows()).toEqual([{ item_id: "the-three-hunters", channel_id: "feats", message_id: "mine-1" }]);
      expect(kit.bot.removed).toEqual([{ channelId: "feats", messageId: "message-1" }]);
    });

    it("answers before the bot has deleted the shadowed message", async () => {
      const mine = kit.db.rows<{ account_id: string }>("SELECT account_id FROM identities WHERE provider = 'google'")[0]?.account_id ?? "";
      kit.db.sqlite.exec(`INSERT INTO feat_posts VALUES ('${mine}', 'the-three-hunters', 'feats', 'mine-1', 1)`);
      await post(hunters);
      kit.bot.removeMany = () => new Promise(() => undefined);
      const code = String((await send(kit.env, "POST", "/session/link", { token: google })).at("code"));
      const flow = await browse(kit.env, "discord", "d-1", { link: code });
      const answer = await send(kit.env, "POST", "/session", { token: google, json: collect(flow) });
      const after: Promise<unknown>[] = [];
      const body = JSON.stringify({ ticket: String(answer.at("ticket")), keep: "mine" });
      const request = new Request("https://account.example/account/join", { method: "POST", headers: { authorization: `Bearer ${google}`, "content-type": "application/json" }, body });
      const response = await worker.fetch(request, kit.env, { waitUntil: (work) => void after.push(work) });
      expect(response.status).toBe(200);
      expect(after).toHaveLength(1);
      expect(rows()).toHaveLength(1);
    });
  });
});

describe("two requests that post the same item at once", () => {
  it("keep one message: the one that lost the row is asked to be removed", async () => {
    let release: () => void = () => undefined;
    kit.bot.gate = new Promise<void>((resolve) => (release = resolve));
    const first = post(hunters);
    const second = post(hunters);
    // Both read "no post yet" and both reach the bot before either writes its row.
    while (kit.bot.posts.length < 2) await new Promise((resolve) => setTimeout(resolve, 1));
    release();
    const answers = await Promise.all([first, second]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(rows()).toHaveLength(1);
    const kept = rows()[0]?.message_id;
    expect(kit.bot.removed.map((one) => one.messageId)).toEqual(["message-1", "message-2"].filter((id) => id !== kept));
    expect(answers.map((answer) => answer.at("result")).sort()).toEqual(["posted", "replaced"]);
  });

  it("remove the message of a request whose account was deleted meanwhile", async () => {
    let release: () => void = () => undefined;
    kit.bot.gate = new Promise<void>((resolve) => (release = resolve));
    const pending = post(hunters);
    while (kit.bot.posts.length < 1) await new Promise((resolve) => setTimeout(resolve, 1));
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    release();
    expect((await pending).status).toBe(401);
    expect(kit.bot.removed.map((one) => one.messageId)).toEqual(["message-1"]);
  });
});

describe("deleting an account", () => {
  it("answers before the bot has deleted the messages: the delete is left to the work after the response", async () => {
    await post(hunters);
    kit.bot.removeMany = () => new Promise(() => undefined);
    const after: Promise<unknown>[] = [];
    const response = await worker.fetch(new Request("https://account.example/account", { method: "DELETE", headers: { authorization: `Bearer ${token}` } }), kit.env, { waitUntil: (work) => void after.push(work) });
    expect(response.status).toBe(204);
    expect(after).toHaveLength(1);
    expect(rows()).toHaveLength(0);
  });

  it("succeeds with only the statements of the Worker before the feats, posts and ticks existed", async () => {
    await post(hunters);
    await send(kit.env, "POST", "/feats", { token, json: { feats: [{ id: "the-road-goes-ever-on", earnedAt: Date.now() - 1000 }], printed: [{ id: "ered-mithrin.see-no-evil", tickedAt: Date.now() - 500 }] } });
    const count = (table: string) => Number(kit.db.rows<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)[0]?.n);
    for (const table of ["feats", "feat_syncs", "printed_ticks", "feat_posts"]) expect(count(table), table).toBe(1);
    // The old account delete (before migrations 0005 to 0007), as a rolled-back Worker runs it.
    const accountId = kit.db.rows<{ id: string }>("SELECT id FROM accounts")[0]?.id ?? "";
    const old = [
      "DELETE FROM sessions WHERE account_id = ?",
      "DELETE FROM links WHERE account_id = ?",
      "DELETE FROM identities WHERE account_id = ?",
      "DELETE FROM saves WHERE account_id = ?",
      "DELETE FROM accounts WHERE id = ?",
    ];
    await kit.db.batch(old.map((sql) => kit.db.prepare(sql).bind(accountId)));
    for (const table of ["accounts", "feats", "feat_syncs", "printed_ticks", "feat_posts"]) expect(count(table), table).toBe(0);
  });
});

describe("the address of a post", () => {
  it("is the message of the channel of the server, by ids, and is left out when an id is not one or the bot named no server", async () => {
    expect(postUrl("1234567890123", "2234567890123", "3234567890123")).toBe("https://discord.com/channels/1234567890123/2234567890123/3234567890123");
    expect(postUrl(undefined, "2234567890123", "3234567890123")).toBeUndefined();
    expect(postUrl("12345/../x", "2234567890123", "3234567890123")).toBeUndefined();
    expect(postUrl("1234567890123", "feats", "3234567890123")).toBeUndefined();
    // The test bot's ids are words, so its answer holds no address.
    expect((await post(hunters)).at("post.url")).toBeUndefined();
  });
});
