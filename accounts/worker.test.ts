// The Worker's edges: CORS, unknown routes and methods, and what no table may hold.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { backup, makeKit, send, signIn, stubProviders, upload, WEB_ORIGIN, type Kit } from "./test-kit.ts";

let kit: Kit;

beforeEach(() => {
  kit = makeKit();
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" } });
});

afterEach(() => vi.unstubAllGlobals());

describe("CORS", () => {
  it("answers a preflight for the web app and the desktop app, with the methods and the headers the client needs", async () => {
    for (const origin of [WEB_ORIGIN, "app://middle-earth-player"]) {
      const reply = await send(kit.env, "OPTIONS", "/save", { headers: { origin, "access-control-request-method": "PUT", "access-control-request-headers": "authorization" } });
      expect(reply.status).toBe(204);
      expect(reply.headers.get("access-control-allow-origin")).toBe(origin);
      expect(reply.headers.get("access-control-allow-methods")).toContain("PUT");
      expect(reply.headers.get("access-control-allow-headers")).toContain("authorization");
      expect(reply.headers.get("access-control-allow-credentials")).toBeNull();
    }
  });

  it("refuses any other origin, on a preflight and on a call", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    for (const origin of ["https://evil.example", "http://web.example", "null", "https://web.example.evil.example"]) {
      expect((await send(kit.env, "OPTIONS", "/save", { headers: { origin } })).status, origin).toBe(403);
      const call = await send(kit.env, "GET", "/save", { token, headers: { origin } });
      expect(call.status, origin).toBe(403);
      expect(call.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("answers an allowed origin's call with its origin, exposes the file headers, and allows a call with no origin (the phone)", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    await upload(kit.env, token, backup());
    const web = await send(kit.env, "GET", "/save/file", { token, headers: { origin: WEB_ORIGIN } });
    expect(web.status).toBe(200);
    expect(web.headers.get("access-control-allow-origin")).toBe(WEB_ORIGIN);
    expect(web.headers.get("access-control-expose-headers")).toContain("x-revision");
    expect(web.headers.get("vary")).toContain("origin");
    const phone = await send(kit.env, "GET", "/save", { token });
    expect(phone.status).toBe(200);
    expect(phone.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("sets no cookie on any answer", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    for (const reply of [await send(kit.env, "GET", "/save", { token }), await send(kit.env, "GET", "/sign-in/google?challenge=x&return=web"), await send(kit.env, "GET", "/nothing")]) {
      expect(reply.headers.get("set-cookie")).toBeNull();
    }
  });
});

describe("routes", () => {
  it("answers 404 for a path that is no route and 405 with Allow for a method that is none", async () => {
    expect((await send(kit.env, "GET", "/")).status).toBe(404);
    expect((await send(kit.env, "GET", "/save/other")).status).toBe(404);
    expect((await send(kit.env, "GET", "/constructor")).status).toBe(404);
    expect((await send(kit.env, "GET", "/__proto__")).status).toBe(404);
    const wrong = await send(kit.env, "POST", "/save");
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("allow")).toBe("GET, PUT");
    expect((await send(kit.env, "DELETE", "/save/file")).status).toBe(405);
    expect((await send(kit.env, "GET", "/account")).status).toBe(405);
    expect((await send(kit.env, "PUT", "/session")).status).toBe(405);
    expect((await send(kit.env, "POST", "/callback/google")).status).toBe(405);
  });

  it("answers with JSON errors that carry a code", async () => {
    const reply = await send(kit.env, "GET", "/save");
    expect(reply.at("error")).toBe("unauthorized");
    expect(typeof reply.at("message")).toBe("string");
  });

  it("fails with a plain 500 and no detail when a store throws", async () => {
    const { token } = await signIn(kit.env, "google", "g-1");
    const broken = { ...kit.env, SAVES: { ...kit.bucket, get: async () => Promise.reject(new Error("r2 down with a secret detail")), put: kit.bucket.put.bind(kit.bucket), delete: kit.bucket.delete.bind(kit.bucket), list: kit.bucket.list.bind(kit.bucket) } };
    await upload(kit.env, token, backup());
    const reply = await send(broken, "GET", "/save/file", { token });
    expect(reply.status).toBe(500);
    expect(reply.text).not.toContain("secret detail");
  });
});

describe("the scheduled run", () => {
  it("deletes expired sign-ins, grants and counts", async () => {
    const worker = (await import("./worker.ts")).default;
    await signIn(kit.env, "google", "g-1");
    kit.db.sqlite.exec("INSERT INTO spent_states VALUES ('s', 1)");
    kit.db.sqlite.exec("INSERT INTO rates VALUES ('a:upload', 1, 2, 5)");
    await worker.scheduled(null, kit.env, { waitUntil: (promise) => void promise });
    expect(kit.db.rows<{ state_hash: string }>("SELECT * FROM spent_states").map((row) => row.state_hash)).not.toContain("s");
    expect(kit.db.rows("SELECT * FROM rates")).toHaveLength(0);
    expect(kit.db.rows("SELECT * FROM sessions")).toHaveLength(1);
  });
});
