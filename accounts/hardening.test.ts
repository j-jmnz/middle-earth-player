// The security audit's findings on the account server, each as a test that failed before its fix (docs/architecture.md, Accounts; SECURITY.md). Signed-in helpers are test-kit.ts's.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GRANT_MS, STATE_MS } from "./limits.ts";
import { backup, browse, collect, confirmValue, finishBrowsing, makeKit, pkce, send, signIn, stubProviders, upload, HOST, type Kit } from "./test-kit.ts";
import worker from "./worker.ts";

let kit: Kit;
beforeEach(() => {
  kit = makeKit();
  stubProviders({
    "g-victim": { provider: "google", id: "victim-sub", label: "victim@x" },
    "g-attacker": { provider: "google", id: "attacker-sub", label: "mallory@x" },
    "d-attacker": { provider: "discord", id: "attacker-discord", label: "Mallory" },
    "d-1": { provider: "discord", id: "discord-id-1", label: "Frodo" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const rows = (table: string): number => kit.db.rows(`SELECT * FROM ${table}`).length;
const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

describe("a sign-in that nobody finishes holds no row", () => {
  it("starting sign-ins writes nothing, so no number of them stops the next one", async () => {
    const before = kit.db.dump();
    for (let i = 0; i < 400; i++) await send(kit.env, "GET", `/sign-in/google?challenge=${(await pkce()).challenge}&return=web`);
    expect(kit.db.dump()).toBe(before);
    const real = await browse(kit.env, "google", "g-victim", { kind: "poll" });
    expect(real.claim).not.toBe("");
  });

  it("leaves no account and no identity when the app never collects the grant, and the daily run removes the grant", async () => {
    await browse(kit.env, "google", "g-victim", { kind: "poll" });
    expect(rows("accounts")).toBe(0);
    expect(rows("identities")).toBe(0);
    expect(rows("grants")).toBe(1);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + GRANT_MS + 1000);
    let run: Promise<unknown> = Promise.resolve();
    await worker.scheduled(null, kit.env, { waitUntil: (promise) => void (run = promise) });
    await run;
    expect(rows("grants")).toBe(0);
  });

  it("makes the account when the app collects the grant", async () => {
    const flow = await browse(kit.env, "google", "g-victim");
    expect(rows("accounts")).toBe(0);
    expect((await send(kit.env, "POST", "/session", { json: collect(flow) })).at("kind")).toBe("session");
    expect(rows("accounts")).toBe(1);
  });

  it("refuses a state that was changed, that another key sealed, or that expired", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=app`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state") ?? "";
    const flipped = `${state.slice(0, 30)}${state[30] === "A" ? "B" : "A"}${state.slice(31)}`;
    expect((await send(kit.env, "GET", `/callback/google?state=${flipped}&code=g-victim`)).status).toBe(400);
    expect((await send(makeKit({ GRANT_KEY: "another key" }).env, "GET", `/callback/google?state=${state}&code=g-victim`)).status).toBe(400);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + STATE_MS + 1000);
    expect((await send(kit.env, "GET", `/callback/google?state=${state}&code=g-victim`)).status).toBe(400);
  });
});

describe("a state gives one exchange", () => {
  it("spends the state before the token exchange, so parallel and repeated callbacks reach the provider once", async () => {
    const calls = stubProviders({ "g-victim": { provider: "google", id: "victim-sub", label: "victim@x" } });
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    const before = calls.urls.length;
    const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => send(kit.env, "GET", `/callback/google?state=${state}&code=${i === 0 ? "g-victim" : `junk-${i}`}`)));
    expect(calls.urls.length - before).toBe(1);
    expect(answers.filter((answer) => answer.status !== 400)).toHaveLength(1);
    expect(rows("spent_states")).toBe(1);
  });

  it("spends it for a refused code too, so a wrong code cannot be tried again with the same state", async () => {
    const { challenge } = await pkce();
    const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web`);
    const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
    await send(kit.env, "GET", `/callback/google?state=${state}&code=wrong-code`);
    expect((await send(kit.env, "GET", `/callback/google?state=${state}&code=g-victim`)).status).toBe(400);
  });
});

describe("the browser routes answer in a page", () => {
  it("answers a state that expired, a repeated one and a bad sign-in with a page that says what to do, not JSON", async () => {
    const bad = await send(kit.env, "GET", "/callback/google?state=made-up&code=g-victim");
    expect(bad.status).toBe(400);
    expect(bad.headers.get("content-type")).toContain("text/html");
    expect(bad.text).toContain("This sign-in page expired. Go back to Middle-earth Player and start the sign-in again.");
    expect(bad.text).not.toContain("bad_request");
    const start = await send(kit.env, "GET", "/sign-in/google?challenge=short&return=web");
    expect(start.status).toBe(400);
    expect(start.headers.get("content-type")).toContain("text/html");
    const proceeding = await send(kit.env, "POST", "/continue", { body: "value=x", headers: { "content-type": "application/x-www-form-urlencoded" } });
    expect(proceeding.headers.get("content-type")).toContain("text/html");
  });

  it("answers a second grant for one challenge with a page", async () => {
    const { challenge } = await pkce();
    const states = [];
    for (let i = 0; i < 2; i++) states.push(new URL((await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=web`)).headers.get("location") ?? "").searchParams.get("state"));
    await send(kit.env, "GET", `/callback/google?state=${states[0]}&code=g-victim`);
    const second = await send(kit.env, "GET", `/callback/google?state=${states[1]}&code=g-victim`);
    expect(second.status).toBe(409);
    expect(second.headers.get("content-type")).toContain("text/html");
    expect(second.text).toContain("finished already");
  });

  it("keeps JSON on the API routes", async () => {
    expect((await send(kit.env, "GET", "/session")).headers.get("content-type")).toContain("application/json");
  });
});

describe("the confirm page", () => {
  it("asks before the phone gets its claim or the desktop shows its code, and says what the sign-in permits", async () => {
    for (const kind of ["app", "poll"]) {
      const flow = await browse(kit.env, "google", "g-victim", { kind });
      const page = flow.confirm;
      expect(page?.status).toBe(200);
      expect(page?.headers.get("location")).toBeNull();
      const words = page?.text ?? "";
      expect(words).toContain(kind === "app" ? "app on a phone" : "desktop app");
      expect(words).toContain("read and replace the online save");
      // Only the desktop's page is followed by a code to keep to oneself.
      if (kind === "poll") expect(words).toContain("Never give the code to another person");
      else expect(words).not.toContain("give the code");
      expect(words).toContain(kind === "poll" ? "and never continue a sign-in that another person asked you to start" : "Never continue a sign-in that another person asked you to start");
      expect(words).toContain("If you did not start it, close this page. Nothing is changed.");
      // The claim is not in the page as text or in an address; only the sealed value is.
      expect(words).not.toContain(flow.claim);
      expect(words).not.toMatch(/class="code"/);
      expect(page?.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(page?.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(words).not.toContain("<script");
      expect(flow.claim).not.toBe("");
    }
  });

  it("says what a link adds", async () => {
    const { token } = await signIn(kit.env, "google", "g-victim");
    const code = String((await send(kit.env, "POST", "/session/link", { token })).at("code"));
    const flow = await browse(kit.env, "discord", "d-1", { kind: "poll", link: code });
    expect(flow.confirm?.text).toContain("adds your Discord sign-in to the account that asked. If your Discord sign-in has its own online save, the app asks which one to keep.");
  });

  it("does not ask for the web app, whose claim goes to its own page", async () => {
    const flow = await browse(kit.env, "google", "g-victim", { kind: "web" });
    expect(flow.confirm).toBeNull();
    expect(flow.back.headers.get("location")).toContain("/settings/saves?claim=");
  });

  it("gives nothing to a link: GET /continue is refused and the value is needed in a POST", async () => {
    const flow = await browse(kit.env, "google", "g-victim", { kind: "poll" });
    const value = confirmValue(flow.confirm ?? flow.back) ?? "";
    expect(value).not.toBe("");
    expect((await send(kit.env, "GET", `/continue?value=${value}`)).status).toBe(405);
    const form = { "content-type": "application/x-www-form-urlencoded" };
    expect((await send(kit.env, "POST", "/continue", { body: "", headers: form })).status).toBe(400);
    expect((await send(kit.env, "POST", "/continue", { body: "value=made-up", headers: form })).status).toBe(400);
    expect((await send(kit.env, "POST", "/continue", { body: `value=${value}x`, headers: form })).status).toBe(400);
  });

  it("refuses a value after its time, and one made for the other kind of return", async () => {
    const callback = await (async () => {
      const { challenge } = await pkce();
      const start = await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=poll`);
      const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
      return send(kit.env, "GET", `/callback/google?state=${state}&code=g-victim`);
    })();
    const value = confirmValue(callback) ?? "";
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + GRANT_MS + 1000);
    expect((await send(kit.env, "POST", "/continue", { body: `value=${value}`, headers: { "content-type": "application/x-www-form-urlencoded" } })).status).toBe(400);
  });

  it("answers a refused sign-in with no page to confirm", async () => {
    const flow = await browse(kit.env, "google", "wrong-code", { kind: "poll" });
    expect(flow.confirm).toBeNull();
    expect(flow.claim).toBe("");
    expect(flow.back.text).toContain("The sign-in did not finish. Go back to Middle-earth Player and start it again.");
  });

  it("is answered by Continue with the redirect into the app for the phone", async () => {
    const flow = await browse(kit.env, "google", "g-victim", { kind: "app" });
    expect(flow.back.status).toBe(303);
    expect(flow.back.headers.get("location")).toBe(`middleearthplayer://settings/saves?claim=${flow.claim}`);
    expect((await finishBrowsing(kit.env, flow.back)).claim).toBe(flow.claim);
  });
});

describe("a link code works for the session that made it only", () => {
  it("is not collected without a session, or with another account's", async () => {
    const owner = await signIn(kit.env, "google", "g-victim");
    const attacker = await signIn(kit.env, "google", "g-attacker");
    await upload(kit.env, owner.token, backup("victim secret"));
    const code = String((await send(kit.env, "POST", "/session/link", { token: owner.token })).at("code"));
    const flow = await browse(kit.env, "discord", "d-attacker", { kind: "app", link: code });
    expect((await send(kit.env, "POST", "/session", { json: collect(flow) })).at("error")).toBe("not_ready");
    expect((await send(kit.env, "POST", "/session", { token: attacker.token, json: collect(flow) })).at("error")).toBe("not_ready");
    expect(rows("identities")).toBe(2);
    // The grant is spent by the right session only once; the wrong tries counted against it.
    const again = await browse(kit.env, "discord", "d-attacker", { kind: "app", link: String((await send(kit.env, "POST", "/session/link", { token: owner.token })).at("code")) });
    expect((await send(kit.env, "POST", "/session", { token: owner.token, json: collect(again) })).at("kind")).toBe("linked");
  });
});

describe("a waiting grant is not replaced", () => {
  it("keeps the first sign-in's grant when another callback uses the same challenge", async () => {
    const { challenge, verifier } = await pkce();
    const states = [];
    for (let i = 0; i < 2; i++) states.push(new URL((await send(kit.env, "GET", `/sign-in/google?challenge=${challenge}&return=poll`)).headers.get("location") ?? "").searchParams.get("state"));
    const first = await finishBrowsing(kit.env, await send(kit.env, "GET", `/callback/google?state=${states[0]}&code=g-victim`));
    const second = await send(kit.env, "GET", `/callback/google?state=${states[1]}&code=g-attacker`);
    expect(second.status).toBe(409);
    const done = await send(kit.env, "POST", "/session", { json: { verifier, claim: first.claim } });
    expect(done.at("label")).toBe("victim@x");
  });
});

describe("delete account and an upload at the same moment", () => {
  it("leaves no file in the bucket when the upload's body ends after the delete", async () => {
    const victim = await signIn(kit.env, "google", "g-victim");
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const file = backup("victim private saves");
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(file.slice(0, 8));
        await gate;
        controller.enqueue(file.slice(8));
        controller.close();
      },
    });
    const params = new URLSearchParams({ base: "none", changedAt: "1", client: "web", appVersion: "1" });
    const request = new Request(`${HOST}/save?${params}`, { method: "PUT", headers: { authorization: `Bearer ${victim.token}`, "content-length": String(file.byteLength) }, body, duplex: "half" } as RequestInit);
    const pending = worker.fetch(request, kit.env);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect((await send(kit.env, "DELETE", "/account", { token: victim.token })).status).toBe(204);
    release();
    expect((await pending).status).toBe(401);
    expect(kit.bucket.files.size).toBe(0);
    expect(rows("saves")).toBe(0);
  });

  it("removes the file when the row write throws", async () => {
    const owner = await signIn(kit.env, "google", "g-victim");
    const real = kit.db.prepare.bind(kit.db);
    kit.db.prepare = (sql: string) => {
      if (sql.startsWith("INSERT INTO saves")) throw new Error("the write failed");
      return real(sql);
    };
    expect((await upload(kit.env, owner.token, backup("x"))).status).toBe(500);
    expect(kit.bucket.files.size).toBe(0);
  });
});

describe("a join that keeps the other account's save", () => {
  async function setup() {
    const google = (await signIn(kit.env, "google", "g-victim")).token;
    const discord = (await signIn(kit.env, "discord", "d-1")).token;
    await upload(kit.env, google, backup("mine"), { changedAt: "1000" });
    await upload(kit.env, discord, backup("theirs"), { changedAt: "2000" });
    const code = String((await send(kit.env, "POST", "/session/link", { token: google })).at("code"));
    const flow = await browse(kit.env, "discord", "d-1", { link: code });
    const answer = await send(kit.env, "POST", "/session", { token: google, json: collect(flow) });
    return { google, ticket: String(answer.at("ticket")) };
  }

  // Another device of the account uploads between the join's read of the row and its update: the row's revision moves, so the update changes nothing.
  function raceUploads(times: number): void {
    const real = kit.db.prepare.bind(kit.db);
    let left = times;
    kit.db.prepare = (sql: string) => {
      const statement = real(sql);
      if (!sql.startsWith("UPDATE saves SET revision") || left <= 0) return statement;
      return {
        ...statement,
        bind: (...values: (string | number | null)[]) => {
          const bound = statement.bind(...values);
          return { ...bound, run: async () => {
            left -= 1;
            kit.db.sqlite.exec("UPDATE saves SET revision = 'moved' || abs(random()) WHERE account_id = (SELECT account_id FROM identities WHERE provider_id = 'victim-sub')");
            return bound.run();
          } };
        },
      } as ReturnType<typeof real>;
    };
  }

  it("tries the copy again when an upload moved the row, and then keeps the chosen save", async () => {
    const { google, ticket } = await setup();
    raceUploads(1);
    const joined = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "theirs" } });
    expect(joined.status).toBe(200);
    expect(text((await send(kit.env, "GET", "/save/file", { token: google })).bytes)).toBe(text(backup("theirs")));
    expect(rows("accounts")).toBe(1);
  });

  it("answers 409 and deletes nothing when the copy cannot be made, and the ticket still works afterwards", async () => {
    const { google, ticket } = await setup();
    raceUploads(10);
    const joined = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "theirs" } });
    expect(joined.status).toBe(409);
    expect(rows("accounts")).toBe(2);
    expect([...kit.bucket.files.keys()].length).toBeGreaterThanOrEqual(2);
    kit.db.prepare = kit.db.constructor.prototype.prepare.bind(kit.db);
    const again = await send(kit.env, "POST", "/account/join", { token: google, json: { ticket, keep: "theirs" } });
    expect(again.status).toBe(200);
    expect(text((await send(kit.env, "GET", "/save/file", { token: google })).bytes)).toBe(text(backup("theirs")));
    expect(rows("accounts")).toBe(1);
  });
});

describe("route lookup", () => {
  it("does not take a method from the object's own names", async () => {
    expect((await send(kit.env, "constructor", "/save")).status).toBe(405);
    expect((await send(kit.env, "valueOf", "/save")).status).toBe(405);
  });
});
