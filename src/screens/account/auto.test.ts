// The automatic upload (auto.ts) over the real account server: off and signed out make no request, only the "device changed" state uploads, the interval holds, and a failure, a 401 and
// a 409 leave everything as it was and are never retried with `replace`.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { send } from "../../../accounts/test-kit";
import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { createSave, writeActive } from "../data/campaign-store";
import { AUTO_INTERVAL_MS, autoUpload } from "./auto";
import { finishSignIn, signIn } from "./sign-in-run";
import { upload, uploadAlone } from "./sync-run";
import { browser, serverIo, startServer, stopServer, type Server } from "./test-server";
import type { TestIo } from "./test-io";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../test/harness/sqlite-async")).drizzleOf }));

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

type Db = Parameters<typeof upload>[0];

async function device(now: number) {
  const db = drizzleOf(openMemory());
  await migrate(db as never, migrations as never);
  const save = createSave(db as never, "fellowship-of-the-ring", 1, { now });
  return { db: db as never as Db, saveId: save.id };
}

// An io that lists each request's route.
function watched(client: string, tokens?: TestIo["tokens"]): { io: TestIo; calls: string[] } {
  const calls: string[] = [];
  const base = serverIo(server, { client, ...(tokens ? { tokens } : {}) });
  const real = base.fetch;
  base.fetch = async (url, init) => (calls.push(`${init.method} ${new URL(url).pathname}`), real(url, init));
  return { io: base, calls };
}

async function signedIn(client: string): Promise<{ io: TestIo; calls: string[] }> {
  const made = watched(client);
  await signIn(made.io, "google");
  await finishSignIn(made.io, await browser(server, made.io.opened[0] ?? "", "g-1"));
  made.calls.length = 0;
  return made;
}

// A device that uploaded once (the same state), then changed.
async function changed() {
  const a = await device(1000);
  const made = await signedIn("web");
  expect((await upload(a.db, made.io)).kind).toBe("done");
  writeActive(a.db, { id: a.saveId, active: null }, 5000);
  made.calls.length = 0;
  return { a, ...made };
}

describe("when it does nothing", () => {
  it("makes no request with the switch off, and none with no session, whatever the switch says", async () => {
    const a = await device(1000);
    const off = watched("web");
    expect(await autoUpload(a.db, off.io)).toBe("off");
    await off.io.tokens.merge({ auto: true });
    expect(await autoUpload(a.db, off.io)).toBe("signed-out");
    const made = await changed();
    expect(await autoUpload(made.a.db, made.io)).toBe("off");
    expect(made.calls).toEqual([]);
    await made.io.tokens.merge({ auto: true, expiresAt: made.io.now() - 1 });
    expect(await autoUpload(made.a.db, made.io)).toBe("signed-out");
    expect([...off.calls, ...made.calls]).toEqual([]);
  });

  it("never sends an empty database over an online save, though its stored revision still matches", async () => {
    // A reinstalled phone keeps its secure storage: the record says the online revision is synced, the new database is empty.
    const { io, calls } = await changed();
    await io.tokens.merge({ auto: true, marker: "from-the-old-install", uploadedAt: null });
    const empty = drizzleOf(openMemory());
    await migrate(empty as never, migrations as never);
    expect(await autoUpload(empty as never as Db, io)).toBe("idle");
    expect(calls).toEqual(["GET /save"]);
  });

  it("waits out the interval after an upload, and then uploads", async () => {
    const { a, io, calls } = await changed();
    await io.tokens.merge({ auto: true, uploadedAt: io.now() - AUTO_INTERVAL_MS + 1000 });
    expect(await autoUpload(a.db, io)).toBe("recent");
    expect(calls).toEqual([]);
    io.clock.at += 2000;
    expect(await autoUpload(a.db, io)).toBe("uploaded");
    expect(calls).toEqual(["GET /save", "POST /feats", "PUT /save", "POST /feats"]);
  });

  it("uploads only in the state where the device changed and the online save did not", async () => {
    // The same: nothing changed since the upload.
    const a = await device(1000);
    const first = await signedIn("web");
    await upload(a.db, first.io);
    await first.io.tokens.merge({ auto: true, uploadedAt: 0 });
    first.calls.length = 0;
    expect(await autoUpload(a.db, first.io)).toBe("idle");
    expect(first.calls).toEqual(["GET /save"]);

    // The online save changed since the last sync, the device did not.
    const b = await device(2000);
    const second = await signedIn("desktop");
    await upload(b.db, second.io, { asked: true, seen: (await first.io.tokens.read()).revision });
    await second.io.tokens.merge({ auto: true, uploadedAt: 0 });
    // The first device never synced since: it holds an old revision and an unchanged marker.
    expect(await autoUpload(a.db, first.io)).toBe("idle");

    // Both changed.
    writeActive(a.db, { id: a.saveId, active: null }, 9000);
    expect(await autoUpload(a.db, first.io)).toBe("idle");
    const online = await send(server.kit.env, "GET", "/save", { token: (await first.io.tokens.read()).token ?? "" });
    expect(JSON.stringify(online.json)).toContain("desktop");
  });

  it("does nothing when there is no online save yet, and never gets or restores", async () => {
    const a = await device(1000);
    const made = await signedIn("web");
    await made.io.tokens.merge({ auto: true });
    // The saves need no upload; the feats still meet the account's, and only once in an interval.
    expect(await autoUpload(a.db, made.io)).toBe("feats");
    expect(made.calls).toEqual(["GET /save", "POST /feats"]);
    expect(await autoUpload(a.db, made.io)).toBe("idle");
    expect(made.calls).toEqual(["GET /save", "POST /feats", "GET /save"]);
    expect(server.kit.bucket.files.size).toBe(0);
  });
});

describe("when it uploads", () => {
  it("sends the file, stores the revision and the time, and then finds both the same", async () => {
    const { a, io, calls } = await changed();
    await io.tokens.merge({ auto: true, uploadedAt: 0 });
    expect(await autoUpload(a.db, io)).toBe("uploaded");
    expect(calls).toEqual(["GET /save", "POST /feats", "PUT /save", "POST /feats"]);
    expect((await io.tokens.read()).uploadedAt).toBe(io.now());
    io.clock.at += AUTO_INTERVAL_MS + 1;
    calls.length = 0;
    expect(await autoUpload(a.db, io)).toBe("feats");
    expect(calls).toEqual(["GET /save", "POST /feats"]);
  });
});

describe("when it fails", () => {
  it("says nothing, changes nothing on the session and tries again the next time", async () => {
    const { a, io } = await changed();
    await io.tokens.merge({ auto: true, uploadedAt: 0 });
    const real = io.fetch;
    io.fetch = async () => {
      throw new TypeError("offline");
    };
    const before = JSON.stringify(await io.tokens.read());
    expect(await autoUpload(a.db, io)).toBe("failed");
    expect(JSON.stringify(await io.tokens.read())).toBe(before);
    expect(io.session.getState().state).toMatchObject({ kind: "signed-in" });
    io.fetch = real;
    expect(await autoUpload(a.db, io)).toBe("uploaded");
  });

  it("ends the session quietly on a 401, as every call does", async () => {
    const { a, io } = await changed();
    await io.tokens.merge({ auto: true, uploadedAt: 0 });
    await send(server.kit.env, "DELETE", "/session", { token: (await io.tokens.read()).token ?? "" });
    expect(await autoUpload(a.db, io)).toBe("failed");
    expect(io.session.getState().state).toEqual({ kind: "ended" });
    expect((await io.tokens.read()).token).toBeNull();
    expect(io.opened).toHaveLength(1);
  });

  it("uploads nothing on a 409, never retries with replace and leaves the other device's save", async () => {
    const { a, io } = await changed();
    await io.tokens.merge({ auto: true, uploadedAt: 0 });
    const other = await device(3000);
    const second = await signedIn("desktop");
    const real = io.fetch;
    const puts: string[] = [];
    // Another device uploads between this device's read and its PUT.
    io.fetch = async (url, init) => {
      if (init.method === "PUT") {
        puts.push(url);
        await uploadAlone(other.db, second.io, { asked: true, seen: (await io.tokens.read()).revision });
      }
      return real(url, init);
    };
    expect(await autoUpload(a.db, io)).toBe("conflict");
    expect(puts).toHaveLength(1);
    expect(puts[0]).not.toContain("replace");
    const online = await send(server.kit.env, "GET", "/save", { token: (await second.io.tokens.read()).token ?? "" });
    expect(JSON.stringify(online.json)).toContain("desktop");
  });
});
