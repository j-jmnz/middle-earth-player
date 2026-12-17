// The player's public side: the public id, the display name and its rules over HTTP (accounts/routes-profile.ts), and what deleting or joining an account does to them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NAME_CHANGE_MS, RATES } from "./limits.ts";
import { browse, collect, makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
beforeEach(() => {
  kit = makeKit();
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "sam@shire.example" },
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const rows = (sql: string): Record<string, unknown>[] => kit.db.rows(sql);
const setName = (token: string, name: unknown) => send(kit.env, "PUT", "/profile/name", { token, json: { name } });

describe("GET /profile", () => {
  it("needs a session", async () => {
    expect((await send(kit.env, "GET", "/profile")).status).toBe(401);
  });

  it("makes a public id on the first read, with no name, and gives the same one after", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const first = await send(kit.env, "GET", "/profile", { token });
    expect(first.status).toBe(200);
    expect(first.at("publicId")).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(first.at("displayName")).toBeNull();
    expect(first.at("nextChangeAt")).toBeNull();
    expect((await send(kit.env, "GET", "/profile", { token })).at("publicId")).toBe(first.at("publicId"));
    expect(rows("SELECT * FROM profiles")).toHaveLength(1);
  });

  it("gives each account its own id, which is neither the account id nor the provider's id", async () => {
    const one = await signIn(kit.env, "google", "g-1");
    const two = await signIn(kit.env, "google", "g-2");
    const a = String((await send(kit.env, "GET", "/profile", { token: one.token })).at("publicId"));
    const b = String((await send(kit.env, "GET", "/profile", { token: two.token })).at("publicId"));
    expect(a).not.toBe(b);
    const accounts = rows("SELECT id FROM accounts").map((row) => String(row["id"]));
    for (const refused of [...accounts, "google-sub-1", "google-sub-2"]) expect([a, b]).not.toContain(refused);
    expect(a).not.toContain("google-sub");
  });

  it("answers neither the account id nor a provider's id, label or email", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    await setName(token, "Frodo");
    const body = (await send(kit.env, "GET", "/profile", { token })).text;
    expect(Object.keys(JSON.parse(body) as object).sort()).toEqual(["displayName", "nextChangeAt", "publicId"]);
    for (const text of ["google-sub-1", "frodo@shire", String(rows("SELECT id FROM accounts")[0]?.["id"])]) expect(body).not.toContain(text);
  });

  it("is limited for each account", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    for (let i = 0; i < RATES.profile.max; i++) expect((await send(kit.env, "GET", "/profile", { token })).status).toBe(200);
    const refused = await send(kit.env, "GET", "/profile", { token });
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toMatch(/^\d+$/);
  });
});

describe("PUT /profile/name", () => {
  it("needs a session and an object with a name", async () => {
    expect((await send(kit.env, "PUT", "/profile/name", { json: { name: "Frodo" } })).status).toBe(401);
    const { token } = await signIn(kit.env, "google", "g-1");
    expect((await send(kit.env, "PUT", "/profile/name", { token })).status).toBe(400);
    expect((await send(kit.env, "PUT", "/profile/name", { token, json: { other: "Frodo" } })).status).toBe(400);
    expect((await send(kit.env, "GET", "/profile/name", { token })).status).toBe(405);
  });

  it("sets the first name at once and answers the profile", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const made = await setName(token, "  Frodo  ");
    expect(made.status).toBe(200);
    expect(made.at("displayName")).toBe("Frodo");
    expect(made.at("nextChangeAt")).toBeNull();
    expect((await send(kit.env, "GET", "/profile", { token })).at("displayName")).toBe("Frodo");
  });

  it("refuses a name the rules refuse, with the reason", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    for (const [name, reason] of [["ab", "too_short"], ["a".repeat(21), "too_long"], ["Fro<>do", "characters"], ["Bilbo  Baggins", "spaces"], ["The Hobbit Frodo", "spaces"], [42, "characters"]] as const) {
      const refused = await setName(token, name);
      expect(refused.status, String(name)).toBe(400);
      expect(refused.at("error")).toBe("bad_request");
      expect(refused.at("reason")).toBe(reason);
    }
    expect((await send(kit.env, "GET", "/profile", { token })).at("displayName")).toBeNull();
  });

  it("refuses a name another player has, with case, accents and look-alike characters folded", async () => {
    const one = await signIn(kit.env, "google", "g-1");
    const two = await signIn(kit.env, "google", "g-2");
    expect((await setName(one.token, "Frodo")).status).toBe(200);
    for (const name of ["Frodo", "FRODO", "frodo", "Fr0d0", "Frodó", "Fr-o'do", "Frod0"]) {
      const refused = await setName(two.token, name);
      expect(refused.status, name).toBe(409);
      expect(refused.at("error")).toBe("name_taken");
    }
    expect((await setName(two.token, "Sam")).status).toBe(200);
    expect(rows("SELECT name_key FROM profiles WHERE name_key IS NOT NULL")).toHaveLength(2);
  });

  it("lets two requests for look-alike names at once give the name to one", async () => {
    const one = await signIn(kit.env, "google", "g-1");
    const two = await signIn(kit.env, "google", "g-2");
    const answers = await Promise.all([setName(one.token, "Pippin"), setName(two.token, "P1pp1n")]);
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
  });

  it("lets an account change the case of its own name, and the same name again is no change", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    await setName(token, "frodo");
    expect((await setName(token, "frodo")).at("nextChangeAt")).toBeNull();
    const changed = await setName(token, "Frodo");
    expect(changed.status).toBe(200);
    expect(changed.at("displayName")).toBe("Frodo");
  });

  it("makes the first pick free and the next change count: refused for seven days with the time left, then allowed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { token } = await signIn(kit.env, "google", "g-1");
    expect((await setName(token, "Frodo")).status).toBe(200);
    // The first pick started no time: a change at once is allowed, and it starts the time.
    const start = Date.now();
    const second = await setName(token, "Mr Baggins");
    expect(second.status).toBe(200);
    expect(second.at("nextChangeAt")).toBe(start + NAME_CHANGE_MS);
    const soon = await setName(token, "Bilbo");
    expect(soon.status).toBe(409);
    expect(soon.at("error")).toBe("name_too_soon");
    expect(soon.at("nextChangeAt")).toBe(start + NAME_CHANGE_MS);
    expect(soon.headers.get("retry-after")).toBe(String(NAME_CHANGE_MS / 1000));
    expect((await send(kit.env, "GET", "/profile", { token })).at("displayName")).toBe("Mr Baggins");
    vi.setSystemTime(start + NAME_CHANGE_MS - 1000);
    expect((await setName(token, "Bilbo")).status).toBe(409);
    vi.setSystemTime(start + NAME_CHANGE_MS);
    const later = await setName(token, "Bilbo");
    expect(later.status).toBe(200);
    expect(later.at("nextChangeAt")).toBe(Date.now() + NAME_CHANGE_MS);
  });

  it("frees the old name for another player once it changed", async () => {
    const one = await signIn(kit.env, "google", "g-1");
    const two = await signIn(kit.env, "google", "g-2");
    await setName(one.token, "Frodo");
    await setName(one.token, "Bilbo");
    expect((await setName(two.token, "Frodo")).status).toBe(200);
  });

  it("is limited for each account, a refused name counted too", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    for (let i = 0; i < RATES.name.max; i++) await setName(token, "a");
    expect((await setName(token, "Frodo")).status).toBe(429);
  });
});

describe("the name in the database", () => {
  it("is stored with its folded key, the public id and no label of the provider", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    await setName(token, "Fr0d0");
    const row = rows("SELECT * FROM profiles")[0] ?? {};
    expect(row["display_name"]).toBe("Fr0d0");
    expect(row["name_key"]).toBe("frodo");
    expect(JSON.stringify(row)).not.toContain("shire");
  });
});

describe("deleting and joining an account", () => {
  it("deletes the name, the public id and the tickets with the account", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    await setName(token, "Frodo");
    await send(kit.env, "POST", "/rooms/ticket", { token, json: { purpose: "open" } });
    expect(rows("SELECT * FROM room_tickets")).toHaveLength(1);
    expect((await send(kit.env, "DELETE", "/account", { token })).status).toBe(204);
    expect(rows("SELECT * FROM profiles")).toHaveLength(0);
    expect(rows("SELECT * FROM room_tickets")).toHaveLength(0);
    expect(kit.db.dump()).not.toContain("Frodo");
    // The name is free again.
    const other = await signIn(kit.env, "google", "g-2");
    expect((await setName(other.token, "Frodo")).status).toBe(200);
  });

  it("keeps the name and the public id of the account that stays when a join folds another into it", async () => {
    const google = await signIn(kit.env, "google", "g-1");
    const discord = await signIn(kit.env, "discord", "d-1");
    await setName(google.token, "Frodo");
    await setName(discord.token, "Gollum");
    const kept = String((await send(kit.env, "GET", "/profile", { token: google.token })).at("publicId"));
    const gone = String((await send(kit.env, "GET", "/profile", { token: discord.token })).at("publicId"));
    const code = String((await send(kit.env, "POST", "/session/link", { token: google.token })).at("code"));
    const flow = await browse(kit.env, "discord", "d-1", { link: code });
    const answer = await send(kit.env, "POST", "/session", { token: google.token, json: collect(flow) });
    const joined = await send(kit.env, "POST", "/account/join", { token: google.token, json: { ticket: answer.at("ticket"), keep: "mine" } });
    expect(joined.status).toBe(200);
    const after = await send(kit.env, "GET", "/profile", { token: google.token });
    expect(after.at("publicId")).toBe(kept);
    expect(after.at("displayName")).toBe("Frodo");
    expect(rows("SELECT public_id FROM profiles").map((row) => row["public_id"])).toEqual([kept]);
    expect(kit.db.dump()).not.toContain(gone);
    expect(kit.db.dump()).not.toContain("Gollum");
  });
});
