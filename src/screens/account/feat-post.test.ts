// Posting a feat to the Discord server from the app (feat-post.ts, api.ts) against the real account server with a fake bot: what a linked member's tap sends and gets, every refusal's reason, the rate limit's
// wait, the live posts and Remove post, and that a signed-out device sends nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { postRequest } from "../../campaign/feats/share/post.ts";
import { NO_SESSION } from "./api";
import { confirmPosting, livePosts, postToDiscord, refreshLivePosts, removeDiscordPost, standingOf } from "./feat-post";
import { EMPTY_STORED } from "./stored";
import { deleteAccount, finishSignIn, signIn, signOut } from "./sign-in-run";
import { browser, serverIo, startServer, stopServer, type Server } from "./test-server";
import { NOW, reply, testIo, type TestIo } from "./test-io";

let server: Server;
beforeEach(() => {
  server = startServer();
  livePosts.setState({ ids: null });
});
afterEach(stopServer);

const earnedOn = { year: 2026, month: 12, day: 8 };
const game = { scenarioId: "passage-through-mirkwood", seats: [["01001", "01005", "01004"]], difficulty: "Normal" as const, rounds: 9 };
const HUNTERS = { kind: "feat" as const, id: "the-three-hunters", earnedOn, game };

async function signedIn(provider: "google" | "discord"): Promise<TestIo> {
  const io = serverIo(server);
  await signIn(io, provider);
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", provider === "google" ? "g-1" : "d-1"));
  return io;
}

describe("the standing of a stored record", () => {
  const record = { ...EMPTY_STORED, token: "t", expiresAt: NOW + 1000, provider: "google" as const, label: "frodo@shire.example", providers: ["google" as const] };

  it("is signed out with no token or an ended session, and sends the player to Settings", () => {
    expect(standingOf(EMPTY_STORED, NOW).standing).toBe("signed-out");
    expect(standingOf({ ...record, expiresAt: NOW - 1 }, NOW).standing).toBe("signed-out");
  });

  it("has no Discord when the account links none, and can post when it does", () => {
    expect(standingOf(record, NOW)).toEqual({ standing: "no-discord", name: null });
    expect(standingOf({ ...record, providers: ["google", "discord"] }, NOW)).toEqual({ standing: "ready", name: null });
  });

  it("knows the Discord name only when the session is Discord's", () => {
    expect(standingOf({ ...record, provider: "discord", label: "Frodo", providers: ["discord"] }, NOW)).toEqual({ standing: "ready", name: "Frodo" });
  });
});

describe("a post", () => {
  it("puts one post in #feats for a linked member, by ids, and the feat is live", async () => {
    const io = await signedIn("discord");
    const outcome = await postToDiscord(io, postRequest({ ...HUNTERS }, true, "light"));
    expect(outcome).toEqual({ kind: "posted", replaced: false, url: null });
    expect(server.kit.bot.posts).toHaveLength(1);
    expect(server.kit.bot.posts[0]?.request).toEqual({ kind: "feat", id: "the-three-hunters", earnedOn, look: "light", game });
    expect([...(livePosts.getState().ids ?? [])]).toEqual(["the-three-hunters"]);
  });

  it("sends no game when the switch is off", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, false, "dark"));
    expect(server.kit.bot.posts[0]?.request.game).toBeNull();
  });

  it("replaces the earlier post of the same feat", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, true, "dark"));
    expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "posted", replaced: true, url: null });
    expect(livePosts.getState().ids?.size).toBe(1);
  });

  it("is refused with no Discord linked, and the post is not made", async () => {
    const io = await signedIn("google");
    expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "no-discord" });
    expect(server.kit.bot.posts).toHaveLength(0);
  });

  it("is refused for a Discord account that is not a member", async () => {
    const io = await signedIn("discord");
    server.kit.bot.answer = () => ({ ok: false, reason: "not-member", message: "no" });
    expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "not-member" });
    expect(livePosts.getState().ids).toBeNull();
  });

  it("is refused signed out with nothing sent, and ends a session the server no longer knows", async () => {
    const calls: string[] = [];
    const out = testIo({ fetch: async (url) => (calls.push(url), reply(200, {})) });
    expect(await postToDiscord(out, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "not-signed-in" });
    expect(calls).toEqual([]);
    const io = await signedIn("discord");
    await io.tokens.merge({ token: "not-a-session" });
    expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "not-signed-in" });
    expect((await io.tokens.read()).token).toBeNull();
  });

  it("says unavailable when the bot is down, and offline with no network", async () => {
    const io = await signedIn("discord");
    server.kit.bot.down = true;
    expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "unavailable" });
    const lost = testIo({ fetch: async () => { throw new Error("offline"); } });
    await lost.tokens.merge({ token: "t", expiresAt: NOW + 1000 });
    expect(await postToDiscord(lost, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "offline" });
  });

  it("reads every reason of the server and the wait of a rate limit", async () => {
    const answer = (status: number, reason: string, headers: Record<string, string> = {}) => testIo({ fetch: async () => reply(status, { result: "refused", reason, message: "x" }, headers) });
    const cases: [number, string, string][] = [[400, "unknown-id", "outdated"], [400, "bad-request", "outdated"], [503, "channel-unset", "channel-unset"], [503, "unavailable", "unavailable"], [403, "no-discord", "no-discord"], [403, "not-member", "not-member"]];
    for (const [status, reason, why] of cases) {
      const io = answer(status, reason);
      await io.tokens.merge({ token: "t", expiresAt: NOW + 1000 });
      expect(await postToDiscord(io, postRequest(HUNTERS, true, "dark")), reason).toEqual({ kind: "refused", why });
    }
    const limited = answer(429, "rate-limited", { "retry-after": "750" });
    await limited.tokens.merge({ token: "t", expiresAt: NOW + 1000 });
    expect(await postToDiscord(limited, postRequest(HUNTERS, true, "dark"))).toEqual({ kind: "refused", why: "rate-limited", retryAfter: 750 });
  });
});

describe("the live posts and Remove post", () => {
  it("lists the live posts, removes one, and answers removed again for a post that is gone", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, true, "dark"));
    livePosts.setState({ ids: null });
    await refreshLivePosts(io);
    expect([...(livePosts.getState().ids ?? [])]).toEqual(["the-three-hunters"]);
    expect(await removeDiscordPost(io, "the-three-hunters")).toEqual({ kind: "removed" });
    expect(server.kit.bot.removed).toHaveLength(1);
    expect(livePosts.getState().ids?.size).toBe(0);
    expect(await removeDiscordPost(io, "the-three-hunters")).toEqual({ kind: "removed" });
  });

  it("keeps the post when the bot cannot delete it, and says to try again", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, true, "dark"));
    server.kit.bot.failRemove = true;
    expect(await removeDiscordPost(io, "the-three-hunters")).toEqual({ kind: "refused", why: "unavailable" });
    expect(livePosts.getState().ids?.has("the-three-hunters")).toBe(true);
  });

  it("makes no request signed out or with no Discord linked", async () => {
    const calls: string[] = [];
    const out = testIo({ fetch: async (url) => (calls.push(url), reply(200, { posts: [] })) });
    await refreshLivePosts(out);
    const google = await signedIn("google");
    const spy = vi.spyOn(google, "fetch");
    await refreshLivePosts(google);
    expect(calls).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
    expect(livePosts.getState().ids?.size).toBe(0);
  });

  it("keeps what it held when the answer fails", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, true, "dark"));
    server.kit.bot.down = true;
    const lost = testIo({ fetch: async () => { throw new Error("offline"); }, tokens: io.tokens });
    await refreshLivePosts(lost);
    expect(livePosts.getState().ids?.has("the-three-hunters")).toBe(true);
  });
});

describe("the first post's confirmation", () => {
  it("is remembered on the device's record and forgotten by the next session", async () => {
    const io = await signedIn("discord");
    expect((await io.tokens.read()).postsConfirmed).toBe(false);
    await confirmPosting(io);
    expect((await io.tokens.read()).postsConfirmed).toBe(true);
    await io.tokens.merge(NO_SESSION);
    expect((await io.tokens.read()).postsConfirmed).toBe(false);
  });
});

describe("the live posts held for the session", () => {
  it("are forgotten when the player signs out, deletes the account or signs in again as another", async () => {
    const io = await signedIn("discord");
    await postToDiscord(io, postRequest(HUNTERS, false, "dark"));
    expect(livePosts.getState().ids?.size).toBe(1);
    await signOut(io);
    expect(livePosts.getState().ids).toBeNull();
    const next = await signedIn("discord");
    await postToDiscord(next, postRequest(HUNTERS, false, "dark"));
    expect(livePosts.getState().ids?.size).toBe(1);
    await deleteAccount(next);
    expect(livePosts.getState().ids).toBeNull();
    livePosts.setState({ ids: new Set(["the-three-hunters"]) });
    await signedIn("discord");
    expect(livePosts.getState().ids).toBeNull();
  });
});

describe("the address of a post in the answer", () => {
  it("is kept when it is a post on Discord and dropped when it is any other address", async () => {
    const { parsePostAnswer } = await import("./answers");
    const url = "https://discord.com/channels/1234567890123/2234567890123/3234567890123";
    expect(parsePostAnswer({ result: "posted", post: { id: "x", postedAt: 1, url } }, null)).toEqual({ kind: "posted", replaced: false, url });
    expect(parsePostAnswer({ result: "replaced", post: { id: "x", postedAt: 1, url: "https://evil.test/channels/1/2/3" } }, null)).toEqual({ kind: "posted", replaced: true, url: null });
    expect(parsePostAnswer({ result: "posted", post: { id: "x", postedAt: 1 } }, null)).toEqual({ kind: "posted", replaced: false, url: null });
  });
});
