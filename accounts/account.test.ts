// Adding the second provider, joining two accounts, and deleting an account.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GRANT_MS, LINK_MS } from "./limits.ts";
import { backup, browse, collect, makeKit, send, signIn, stubProviders, upload, type Kit } from "./test-kit.ts";

let kit: Kit;

beforeEach(() => {
  kit = makeKit();
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
const count = (table: string): number => kit.db.rows(`SELECT * FROM ${table}`).length;

async function linkCode(token: string): Promise<string> {
  return String((await send(kit.env, "POST", "/session/link", { token })).at("code"));
}

describe("adding the second provider", () => {
  it("adds the identity to the signed-in account, with no new account and no new token", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const flow = await browse(kit.env, "discord", "d-1", { link: await linkCode(token) });
    const answer = await send(kit.env, "POST", "/session", { token, json: collect(flow) });
    expect(answer.status).toBe(200);
    expect(answer.at("kind")).toBe("linked");
    expect(answer.at("token")).toBeUndefined();
    expect(answer.at("label")).toBe("Frodo");
    expect(answer.at("providers")).toEqual(["google", "discord"]);
    expect(count("accounts")).toBe(1);
    expect(count("identities")).toBe(2);
    expect((await send(kit.env, "GET", "/session", { token })).at("providers")).toEqual(["google", "discord"]);
    // Either provider now signs in to the same account.
    const again = await signIn(kit.env, "discord", "d-1");
    expect(again.answer.at("providers")).toEqual(["google", "discord"]);
    expect(count("accounts")).toBe(1);
  });

  it("uses a link code once, and refuses one that is unknown or expired", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const code = await linkCode(token);
    expect((await browse(kit.env, "discord", "d-1", { link: code })).start.status).toBe(302);
    expect((await browse(kit.env, "discord", "d-1", { link: code })).start.status).toBe(400);
    expect((await browse(kit.env, "discord", "d-1", { link: "made-up" })).start.status).toBe(400);
    vi.useFakeTimers({ toFake: ["Date"] });
    const late = await linkCode(token);
    vi.setSystemTime(Date.now() + LINK_MS + 1000);
    expect((await browse(kit.env, "discord", "d-1", { link: late })).start.status).toBe(400);
  });

  it("needs a session to make a link code", async () => {
    expect((await send(kit.env, "POST", "/session/link")).status).toBe(401);
  });

  it("leaves a second identity of a provider the account has unlinked: one each, decided when the grant is collected", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const flow = await browse(kit.env, "google", "g-2", { link: await linkCode(token) });
    expect((await send(kit.env, "POST", "/session", { token, json: collect(flow) })).status).toBe(409);
    expect(count("identities")).toBe(1);
  });

  it("adds no identity at the callback: a link nobody collects, or that expires, adds nothing", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    // The attack: the link address goes to someone else, who signs in with their own Discord account. The browser finishes; the app that asked never collects.
    const flow = await browse(kit.env, "discord", "d-1", { link: await linkCode(token) });
    expect(flow.claim).not.toBe("");
    expect(count("identities")).toBe(1);
    expect(kit.db.rows("SELECT * FROM grants")).toHaveLength(1);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + GRANT_MS + 1000);
    expect((await send(kit.env, "POST", "/session", { json: collect(flow) })).status).toBe(404);
    expect(count("identities")).toBe(1);
    // The victim's later sign-in lands in the victim's own account, not the attacker's.
    const victim = await signIn(kit.env, "discord", "d-1");
    expect(victim.answer.at("providers")).toEqual(["discord"]);
    expect(count("accounts")).toBe(2);
  });

  it("collects nothing for an account that was deleted before the grant was collected, and fails cleanly if a grant is left behind", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const flow = await browse(kit.env, "discord", "d-1", { link: await linkCode(token) });
    // The delete removes the grant too; a callback that was still running when it ran leaves one behind, which is put back here.
    const grant = kit.db.sqlite.prepare("SELECT * FROM grants").get() as Record<string, string | number | null>;
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect((await send(kit.env, "POST", "/session", { json: collect(flow) })).at("error")).toBe("not_ready");
    kit.db.sqlite.prepare(`INSERT INTO grants (${Object.keys(grant).join(", ")}) VALUES (${Object.keys(grant).map(() => "?").join(", ")})`).run(...Object.values(grant));
    // The session died with the account, so the grant of a link is not collected at all.
    const answer = await send(kit.env, "POST", "/session", { token, json: collect(flow) });
    expect(answer.status).toBe(404);
    expect(answer.at("error")).toBe("not_ready");
    expect(count("identities")).toBe(0);
  });
});

describe("an identity that has an account of its own", () => {
  let google: string;
  let discord: string;

  // Frodo has a Google account with a save; Sam's Discord account has a save; Frodo then links Discord.
  beforeEach(async () => {
    google = (await signIn(kit.env, "google", "g-1")).token;
    discord = (await signIn(kit.env, "discord", "d-1")).token;
    await upload(kit.env, google, backup("google save"), { changedAt: "1000", client: "web" });
    await upload(kit.env, discord, backup("discord save"), { changedAt: "2000", client: "phone" });
  });

  async function conflict() {
    const flow = await browse(kit.env, "discord", "d-1", { link: await linkCode(google) });
    return send(kit.env, "POST", "/session", { token: google, json: collect(flow) });
  }

  it("joins nothing, and answers with both accounts' online saves and a ticket", async () => {
    const answer = await conflict();
    expect(answer.status).toBe(200);
    expect(answer.at("kind")).toBe("conflict");
    expect(answer.at("mine.changedAt")).toBe(1000);
    expect(answer.at("mine.client")).toBe("web");
    expect(answer.at("other.changedAt")).toBe(2000);
    expect(answer.at("other.client")).toBe("phone");
    expect(String(answer.at("ticket")).length).toBeGreaterThan(20);
    expect(answer.at("token")).toBeUndefined();
    expect(count("accounts")).toBe(2);
    expect(count("identities")).toBe(2);
    expect(kit.bucket.files.size).toBe(2);
    expect((await send(kit.env, "GET", "/session", { token: google })).at("providers")).toEqual(["google"]);
    expect((await send(kit.env, "GET", "/session", { token: discord })).at("providers")).toEqual(["discord"]);
  });

  it("keeps the signed-in account's save when the player chose it, and deletes the other account's rows and files", async () => {
    const ticket = String((await conflict()).at("ticket"));
    const join = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "mine" } });
    expect(join.status).toBe(200);
    expect(join.at("providers")).toEqual(["google", "discord"]);
    expect(join.at("save.changedAt")).toBe(1000);
    expect(count("accounts")).toBe(1);
    expect(count("saves")).toBe(1);
    expect(kit.bucket.files.size).toBe(1);
    expect(text((await send(kit.env, "GET", "/save/file", { token: google })).bytes)).toBe(text(backup("google save")));
    expect((await send(kit.env, "GET", "/session", { token: discord })).status).toBe(401);
    // Signing in with Discord now reaches the one account.
    const again = await signIn(kit.env, "discord", "d-1");
    expect(again.answer.at("providers")).toEqual(["google", "discord"]);
    expect(text((await send(kit.env, "GET", "/save/file", { token: again.token })).bytes)).toBe(text(backup("google save")));
  });

  it("keeps the other account's save when the player chose it, and the replaced file is the safety copy", async () => {
    const ticket = String((await conflict()).at("ticket"));
    const join = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "theirs" } });
    expect(join.at("save.changedAt")).toBe(2000);
    expect(join.at("save.client")).toBe("phone");
    expect(text((await send(kit.env, "GET", "/save/file", { token: google })).bytes)).toBe(text(backup("discord save")));
    expect(text((await send(kit.env, "GET", "/save/previous", { token: google })).bytes)).toBe(text(backup("google save")));
    expect(count("accounts")).toBe(1);
    expect(kit.bucket.files.size).toBe(2);
  });

  it("folds the other account's feats into this one with the earlier date of each, whichever save stays", async () => {
    const day = Date.now() - 86_400_000;
    await send(kit.env, "POST", "/feats", { token: google, json: { feats: [{ id: "onward", earnedAt: day + 500 }, { id: "swift-arrows", earnedAt: day }] } });
    await send(kit.env, "POST", "/feats", { token: discord, json: { feats: [{ id: "onward", earnedAt: day }, { id: "shield-wall", earnedAt: day + 7 }] } });
    const ticket = String((await conflict()).at("ticket"));
    await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "theirs" } });
    const rows = (await send(kit.env, "POST", "/feats", { token: google, json: { feats: [] } })).at("feats") as { id: string; earnedAt: number }[];
    expect(rows).toEqual([{ id: "onward", earnedAt: day }, { id: "swift-arrows", earnedAt: day }, { id: "shield-wall", earnedAt: day + 7 }]);
    expect(count("feats")).toBe(3);
  });

  it("leaves no request count of the account the join deleted", async () => {
    const discordAccount = kit.db.rows<{ account_id: string }>("SELECT account_id FROM identities WHERE provider_id = 'discord-id-1'")[0]?.account_id ?? "none";
    const ticket = String((await conflict()).at("ticket"));
    await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "mine" } });
    expect(kit.db.rows<{ key: string }>("SELECT key FROM rates").filter((row) => row.key.startsWith(`${discordAccount}:`))).toHaveLength(0);
  });

  it("uses a ticket once, and only for the account it was made for", async () => {
    const ticket = String((await conflict()).at("ticket"));
    expect((await send(kit.env, "POST", "/account/join", { token: discord, json: { ticket, keep: "mine" } })).status).toBe(404);
    expect(count("accounts")).toBe(2);
    expect((await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "mine" } })).status).toBe(200);
    expect((await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "mine" } })).status).toBe(404);
  });

  it("refuses a join with no ticket, a choice that is neither, or no session", async () => {
    const ticket = String((await conflict()).at("ticket"));
    expect((await send(kit.env, "POST", "/account/join", { token: google, json: { keep: "mine" } })).status).toBe(400);
    expect((await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "both" } })).status).toBe(400);
    expect((await send(kit.env, "POST", "/account/join", { json: { ticket, keep: "mine" } })).status).toBe(401);
    expect(count("accounts")).toBe(2);
  });

  it("drops the other account's identity of a provider this account has, with the account", async () => {
    // The Discord account also has a second Google identity (Sam's). Frodo's account has Google already, so only Discord moves.
    const linkSam = await browse(kit.env, "google", "g-2", { link: await linkCode(discord) });
    expect((await send(kit.env, "POST", "/session", { token: discord, json: collect(linkSam) })).at("kind")).toBe("linked");
    const answer = await conflict();
    const join = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket: String(answer.at("ticket")), keep: "mine" } });
    expect(join.at("providers")).toEqual(["google", "discord"]);
    expect(kit.db.rows<{ provider_id: string }>("SELECT provider_id FROM identities ORDER BY provider_id").map((row) => row.provider_id)).toEqual(["discord-id-1", "google-sub-1"]);
    expect(count("accounts")).toBe(1);
  });
});

describe("DELETE /account", () => {
  it("deletes every row and file of the account and none of another's", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const code = await linkCode(token);
    const flow = await browse(kit.env, "discord", "d-1", { link: code });
    await send(kit.env, "POST", "/session", { token, json: collect(flow) });
    let revision = String((await upload(kit.env, token, backup("a"))).at("save.revision"));
    await upload(kit.env, token, backup("b"), { base: revision });
    await browse(kit.env, "google", "g-1");
    await send(kit.env, "POST", "/session/link", { token });
    const sam = await signIn(kit.env, "google", "g-2");
    revision = String((await upload(kit.env, sam.token, backup("sam"))).at("save.revision"));
    expect(kit.bucket.files.size).toBe(3);
    // The request counts of the account.
    const accountOfFrodo = kit.db.rows<{ account_id: string }>("SELECT account_id FROM identities WHERE provider_id = 'google-sub-1'")[0]?.account_id ?? "none";
    expect(kit.db.rows<{ key: string }>("SELECT key FROM rates").some((row) => row.key.startsWith(`${accountOfFrodo}:`))).toBe(true);

    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect((await send(kit.env, "GET", "/session", { token })).status).toBe(401);
    for (const table of ["accounts", "identities", "sessions", "saves"]) expect(count(table), table).toBe(1);
    for (const table of ["links", "grants", "joins"]) expect(count(table), table).toBe(0);
    expect(kit.db.rows<{ provider_id: string }>("SELECT provider_id FROM identities")).toEqual([{ provider_id: "google-sub-2" }]);
    expect([...kit.bucket.files.keys()]).toHaveLength(1);
    expect(kit.db.rows<{ key: string }>("SELECT key FROM rates").every((row) => !row.key.startsWith(`${accountOfFrodo}:`))).toBe(true);
    expect(text((await send(kit.env, "GET", "/save/file", { token: sam.token })).bytes)).toBe(text(backup("sam")));
    // The same identity signs in to a new, empty account.
    const back = await signIn(kit.env, "google", "g-1");
    expect((await send(kit.env, "GET", "/save", { token: back.token })).json).toEqual({ save: null });
  });

  it("needs a session", async () => {
    expect((await send(kit.env, "DELETE", "/account")).status).toBe(401);
  });
});
