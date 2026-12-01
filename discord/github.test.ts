// Issue updates through the Worker's /github route, with GitHub's signature made from a test secret and every outgoing
// request answered by a stub.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "./env.ts";
import { closedBy, issueMessage } from "./github.ts";
import worker from "./worker.ts";

const env: Env = {
  DISCORD_PUBLIC_KEY: "00",
  DISCORD_APPLICATION_ID: "100",
  DISCORD_BOT_TOKEN: "bot",
  GITHUB_TOKEN: "gh",
  GITHUB_WEBHOOK_SECRET: "hook",
  GITHUB_REPO: "owner/repo",
  GITHUB_ISSUE_AUTHOR: "Issue-Bot",
};

afterEach(() => vi.unstubAllGlobals());

async function delivery(event: string, payload: unknown, secret = "hook"): Promise<Request> {
  const body = JSON.stringify(payload);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const signature = `sha256=${[...mac].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  return new Request("https://bot.example/github", { method: "POST", body, headers: { "x-github-event": event, "x-hub-signature-256": signature } });
}

type Call = { method: string; url: string; body: any };

function stubFetch(routes: Record<string, unknown>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const parsed = new URL(url);
    calls.push({ method, url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const route = `${method} ${parsed.host}${parsed.pathname.replace("/api/v10", "")}`;
    if (!(route in routes)) return new Response("not found", { status: 404 });
    const answer = routes[route];
    return answer instanceof Response ? answer : Response.json(answer);
  });
  return calls;
}

const fromMessage = { number: 42, title: "Gandalf costs 5", html_url: "https://github.com/owner/repo/issues/42", user: { login: "issue-bot" }, body: "Text\n<!-- discord issue:m:200:300 -->" };
const fromThread = { ...fromMessage, body: "Text\n<!-- discord issue:t:500:0 -->" };
const run = (request: Request, bindings = env) => worker.fetch(request, bindings, { waitUntil: () => {} });

describe("issue updates", () => {
  it("refuses a delivery GitHub did not sign with the secret", async () => {
    const response = await run(await delivery("issues", { action: "closed", issue: fromMessage }, "other"));
    expect(response.status).toBe(401);
  });

  it("posts in the thread on the report message when its issue is closed as fixed", async () => {
    const calls = stubFetch({ "GET discord.com/channels/300": { id: "300", type: 11, parent_id: "200" }, "POST discord.com/channels/300/messages": {} });
    const response = await run(await delivery("issues", { action: "closed", issue: { ...fromMessage, state_reason: "completed" } }));
    expect(response.status).toBe(200);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual(["GET /api/v10/channels/300", "POST /api/v10/channels/300/messages"]);
    expect(calls[1]!.body).toEqual({
      content: "🎉 Good news: **[#42](<https://github.com/owner/repo/issues/42>)** is fixed! The fix will be in the next app update, and I'll let you know here when it's out.",
      flags: 4,
      allowed_mentions: { parse: [] },
    });
  });

  it("replies to the report message when the bot may not start a thread on it", async () => {
    const calls = stubFetch({
      "POST discord.com/channels/200/messages/300/threads": new Response("Missing Permissions", { status: 403 }),
      "POST discord.com/channels/200/messages": {},
    });
    await run(await delivery("issues", { action: "reopened", issue: fromMessage }));
    const threadAsked = calls.find((call) => call.url.endsWith("/threads"))!;
    expect(threadAsked.body).toEqual({ name: "#42 Gandalf costs 5", auto_archive_duration: 10080 });
    expect(calls.at(-1)!.body).toMatchObject({ content: expect.stringContaining("has been reopened"), message_reference: { message_id: "300" } });
  });

  it("never posts in a channel that is not a thread of the report's channel, whatever the marker's message id names", async () => {
    for (const other of [{ id: "300", type: 0, guild_id: "9" }, { id: "300", type: 11, parent_id: "777" }]) {
      const calls = stubFetch({
        "GET discord.com/channels/300": other,
        "POST discord.com/channels/300/messages": {},
        "POST discord.com/channels/200/messages": {},
      });
      await run(await delivery("issues", { action: "reopened", issue: fromMessage }));
      const posts = calls.filter((call) => call.method === "POST").map((call) => new URL(call.url).pathname);
      expect(posts).toEqual(["/api/v10/channels/200/messages"]);
      vi.unstubAllGlobals();
    }
  });

  it("posts in the thread when a person comments, quoting the comment", async () => {
    const calls = stubFetch({ "POST discord.com/channels/500/messages": {} });
    const comment = { body: "Fixed on main.\nPlease check.", html_url: "https://github.com/owner/repo/issues/42#c1", user: { login: "j", type: "User" } };
    await run(await delivery("issue_comment", { action: "created", issue: fromThread, comment }));
    expect(calls[0]!.body.content).toBe("💬 **j** replied on GitHub:\n> Fixed on main.\n> Please check.\n[Read the full comment](<https://github.com/owner/repo/issues/42#c1>)");
    expect(calls[0]!.body.message_reference).toBeUndefined();
  });

  it("leaves an agent's Generated by footer out of the quote", async () => {
    const calls = stubFetch({ "POST discord.com/channels/500/messages": {} });
    const body = "The fix is on main.\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_\n";
    const comment = { body, html_url: "https://github.com/owner/repo/issues/42#c2", user: { login: "j", type: "User" } };
    await run(await delivery("issue_comment", { action: "created", issue: fromThread, comment }));
    expect(calls[0]!.body.content).toBe("💬 **j** replied on GitHub:\n> The fix is on main.\n[Read the full comment](<https://github.com/owner/repo/issues/42#c2>)");
    expect(calls[0]!.body.flags).toBe(4);
  });

  it("posts nothing for a bot's comment, a pull request, or an issue the bot did not make", async () => {
    const calls = stubFetch({});
    const bot = { body: "CI", html_url: "x", user: { login: "ci[bot]", type: "Bot" } };
    await run(await delivery("issue_comment", { action: "created", issue: fromThread, comment: bot }));
    await run(await delivery("issues", { action: "closed", issue: { ...fromThread, pull_request: {} } }));
    await run(await delivery("issues", { action: "closed", issue: { ...fromThread, body: "No marker" } }));
    expect(calls).toEqual([]);
  });

  it("follows no marker in an issue that another account wrote, and none while the author is unset", async () => {
    const calls = stubFetch({
      "GET api.github.com/repos/owner/repo/issues/42": { ...fromMessage, user: { login: "stranger" } },
      "POST discord.com/channels/500/messages": {},
      "POST discord.com/channels/200/messages": {},
    });
    const comment = { body: "@everyone free cards", html_url: "x", user: { login: "stranger", type: "User" } };
    const strangers = { ...fromThread, user: { login: "stranger" } };
    expect(await (await run(await delivery("issue_comment", { action: "created", issue: strangers, comment }))).text()).toBe("Nothing to post.");
    await run(await delivery("issues", { action: "reopened", issue: { ...fromMessage, user: null } }));
    const release = { tag_name: "v0.4.0", html_url: "x", body: "- A (closes #42)", prerelease: false, draft: false };
    await run(await delivery("release", { action: "published", release }));
    await run(await delivery("issues", { action: "reopened", issue: fromThread }), { ...env, GITHUB_ISSUE_AUTHOR: undefined });
    await run(await delivery("issues", { action: "reopened", issue: fromThread }), { ...env, GITHUB_ISSUE_AUTHOR: " " });
    expect(calls.filter((call) => call.method !== "GET")).toEqual([]);
  });

  it("tells each report that a published release closes which version has its fix, then stops following it", async () => {
    const calls = stubFetch({
      "GET api.github.com/repos/owner/repo/issues/42": fromMessage,
      "GET api.github.com/repos/owner/repo/issues/7": { ...fromThread, number: 7, body: "Not from Discord" },
      "GET discord.com/channels/300": { id: "300", type: 11, parent_id: "200" },
      "POST discord.com/channels/300/messages": {},
      "PATCH api.github.com/repos/owner/repo/issues/42": {},
    });
    const release = { tag_name: "v0.4.0", html_url: "https://github.com/owner/repo/releases/v0.4.0", body: "- Fix Gandalf's cost (closes #42, #7)\n- Other (see #9)", prerelease: false, draft: false };
    await run(await delivery("release", { action: "published", release }));
    const posts = calls.filter((call) => call.method === "POST");
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body.content).toBe("🚀 The fix for **[#42](<https://github.com/owner/repo/issues/42>)** is out in **v0.4.0**! Update the app to get it. [Release notes](<https://github.com/owner/repo/releases/v0.4.0>)");
    const retired = calls.filter((call) => call.method === "PATCH");
    expect(retired.map((call) => [call.url, call.body])).toEqual([["https://api.github.com/repos/owner/repo/issues/42", { body: "Text\n<!-- discord released issue:m:200:300 -->" }]]);
  });

  it("posts the release to every report when one report's post or edit fails, then answers 500 with each reason", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = stubFetch({
      "POST discord.com/channels/900/messages": new Response("Missing Permissions", { status: 403 }),
      "GET api.github.com/repos/owner/repo/issues/42": fromMessage,
      "GET api.github.com/repos/owner/repo/issues/7": { ...fromThread, number: 7 },
      "GET api.github.com/repos/owner/repo/issues/8": { ...fromMessage, number: 8, body: "Text\n<!-- discord issue:m:600:700 -->" },
      "GET discord.com/channels/300": { id: "300", type: 11, parent_id: "200" },
      "GET discord.com/channels/700": { id: "700", type: 11, parent_id: "600" },
      "POST discord.com/channels/300/messages": {},
      "POST discord.com/channels/500/messages": {},
      "POST discord.com/channels/700/messages": {},
      "PATCH api.github.com/repos/owner/repo/issues/42": new Response("Resource not accessible", { status: 403 }),
      "PATCH api.github.com/repos/owner/repo/issues/7": {},
      "PATCH api.github.com/repos/owner/repo/issues/8": {},
    });
    const release = { tag_name: "v0.4.0", html_url: "x", body: "- A (closes #42, #7, #8)", prerelease: false, draft: false };
    const response = await run(await delivery("release", { action: "published", release }), { ...env, RELEASES_CHANNEL_ID: "900" });
    const posted = calls.filter((call) => call.method === "POST").map((call) => call.url.replace("https://discord.com/api/v10", ""));
    expect(posted.sort()).toEqual(["/channels/300/messages", "/channels/500/messages", "/channels/700/messages", "/channels/900/messages"]);
    expect(calls.filter((call) => call.method === "PATCH").map((call) => call.url)).toHaveLength(3);
    expect(response.status).toBe(500);
    const reasons = await response.text();
    expect(reasons).toMatch(/^announcement: Discord POST \/channels\/900\/messages answered 403/m);
    expect(reasons).toMatch(/^#42: GitHub answered 403: Resource not accessible$/m);
    expect(reasons).not.toMatch(/#7|#8/);
  });

  it("tells an idea's report that a release has the change", async () => {
    const calls = stubFetch({
      "GET api.github.com/repos/owner/repo/issues/42": { ...fromMessage, labels: [{ name: "enhancement" }] },
      "GET discord.com/channels/300": { id: "300", type: 11, parent_id: "200" },
      "POST discord.com/channels/300/messages": {},
      "PATCH api.github.com/repos/owner/repo/issues/42": {},
    });
    const release = { tag_name: "v0.4.0", html_url: "x", body: "- Show the threat total (closes #42)", prerelease: false, draft: false };
    await run(await delivery("release", { action: "published", release }));
    expect(calls.find((call) => call.method === "POST")!.body.content).toMatch(/^🚀 The change for \*\*\[#42\]/);
  });

  it("posts nothing more once the release is posted", async () => {
    const calls = stubFetch({});
    const released = { ...fromMessage, body: "Text\n<!-- discord released issue:m:200:300 -->" };
    const comment = { body: "Thanks!", html_url: "x", user: { login: "j", type: "User" } };
    await run(await delivery("issue_comment", { action: "created", issue: released, comment }));
    await run(await delivery("issues", { action: "reopened", issue: released }));
    expect(calls).toEqual([]);
  });

  it("answers 500 when Discord refuses the post, so GitHub can send it again", async () => {
    stubFetch({ "GET discord.com/channels/300": { id: "300", type: 11, parent_id: "200" }, "POST discord.com/channels/300/messages": new Response("Missing Permissions", { status: 403 }) });
    const response = await run(await delivery("issues", { action: "reopened", issue: fromMessage }));
    expect(response.status).toBe(500);
  });

  it("words the updates of an improvement idea as a change, not a fix", async () => {
    const idea = { ...fromMessage, labels: [{ name: "enhancement" }] };
    expect(issueMessage("issues", { action: "closed", issue: { ...idea, state_reason: "completed" } })).toContain("is done! It will be in the next app update");
    expect(issueMessage("issues", { action: "closed", issue: { ...idea, state_reason: "duplicate" } })).toContain("was already suggested");
  });

  it("words each closing reason and reads the release notes' issue list", () => {
    expect(issueMessage("issues", { action: "closed", issue: { ...fromMessage, state_reason: "not_planned" } })).toContain("closed without a change");
    expect(issueMessage("issues", { action: "closed", issue: { ...fromMessage, state_reason: "duplicate" } })).toContain("closed as a duplicate");
    expect(issueMessage("issues", { action: "labeled", issue: fromMessage })).toBeNull();
    expect(issueMessage("issues", { action: "closed", issue: { ...fromMessage, state_reason: "completed" }, sender: { login: "github-actions[bot]" } })).toBeNull();
    expect(closedBy("- A (closes #1, #2; see #3)\n- B (closes #2)")).toEqual([1, 2]);
  });
});
