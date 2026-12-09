// Upload and get (sync-run.ts) between two devices, each an in-memory user.db, through the real account server: what is stored after each, the conflict that uploads nothing, the
// replace the player chose, and the restore that asks first and runs through the file restore's checks.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { send } from "../../../accounts/test-kit";
import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { createSave, writeActive } from "../data/campaign-store";
import { pendingRuns, queueRun } from "../data/pending-runs";
import { readDeviceChange } from "./device-change";
import { compareLatest } from "./latest";
import { finishSignIn, refreshSession, signIn } from "./sign-in-run";
import { get, upload, type Answered } from "./sync-run";
import { browser, serverIo, startServer, stopServer, type Server } from "./test-server";
import type { TestIo } from "./test-io";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../test/harness/sqlite-async")).drizzleOf }));

const ASKED: Answered = { asked: true, seen: null };

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

async function device(seats: 1 | 2, now: number) {
  const client = openMemory();
  const db = drizzleOf(client);
  await migrate(db as never, migrations as never);
  const save = createSave(db as never, "fellowship-of-the-ring", seats, { now });
  return { client, db: db as never as Parameters<typeof upload>[0], saveId: save.id };
}

async function signedIn(client: string): Promise<TestIo> {
  const io = serverIo(server, { client });
  await signIn(io, "google");
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", "g-1"));
  return io;
}

const saveIds = (client: ReturnType<typeof openMemory>): string[] => (client.raw.prepare("SELECT id FROM saves ORDER BY id").all() as { id: string }[]).map((row) => row.id);

describe("upload", () => {
  it("does not send an empty device's database, with or without an answer, and the online save stays", async () => {
    const a = await device(1, 1000);
    const io = await signedIn("web");
    expect((await upload(a.db, io)).kind).toBe("done");
    const empty = drizzleOf(openMemory());
    await migrate(empty as never, migrations as never);
    const emptyDb = empty as never as Parameters<typeof upload>[0];
    const stored = await io.tokens.read();
    expect(await upload(emptyDb, io)).toMatchObject({ kind: "failed", say: { failed: true } });
    expect(await upload(emptyDb, io, { asked: true, seen: stored.revision })).toMatchObject({ kind: "failed" });
    expect((await io.tokens.read()).revision).toBe(stored.revision);
    expect((await send(server.kit.env, "GET", "/save", { token: stored.token ?? "" })).at("save.revision")).toBe(stored.revision);
  });

  it("stores the revision, the change marker and the time, and sends the change time, the client and the version", async () => {
    const a = await device(1, 1000);
    const io = await signedIn("web");
    const result = await upload(a.db, io);
    expect(result).toMatchObject({ kind: "done", say: { text: "Your saves are online.", failed: false }, online: { changedAt: 1000, client: "web", appVersion: "1.2.3" } });
    const stored = await io.tokens.read();
    expect(stored).toMatchObject({ revision: result.kind === "done" ? result.online.revision : "", marker: readDeviceChange(a.db).marker, uploadedAt: io.now() });
    // Nothing changed since: the comparison says both are the same.
    const online = result.kind === "done" ? result.online : null;
    const change = readDeviceChange(a.db);
    expect(compareLatest({ deviceChangedAt: change.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: change.marker, hasSaves: change.hasSaves, online })).toEqual({ state: "same" });
    writeActive(a.db, { id: a.saveId, active: null }, 5000);
    const moved = readDeviceChange(a.db);
    expect(compareLatest({ deviceChangedAt: moved.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: moved.marker, hasSaves: true, online })).toEqual({ state: "device" });
  });

  it("writes the runs still queued into the file first", async () => {
    const a = await device(1, 1000);
    const io = await signedIn("web");
    let ran = false;
    queueRun(() => {
      ran = true;
    });
    await upload(a.db, io);
    expect(ran).toBe(true);
    expect(pendingRuns()).toBe(0);
  });

  it("uploads nothing when the online save is at another revision, and returns what the server holds", async () => {
    const a = await device(1, 1000);
    const b = await device(2, 2000);
    const first = await signedIn("web");
    const second = await signedIn("desktop");
    await upload(a.db, first);
    const refused = await upload(b.db, second);
    expect(refused).toMatchObject({ kind: "conflict", say: { failed: true }, online: { client: "web" } });
    expect((await second.tokens.read()).revision).toBeNull();
    expect(server.kit.db.rows("SELECT * FROM saves")).toHaveLength(1);
    expect(server.kit.bucket.files.size).toBe(1);
  });

  it("replaces the online save only when the caller passes the player's answer", async () => {
    const a = await device(1, 1000);
    const b = await device(2, 2000);
    const first = await signedIn("web");
    const second = await signedIn("desktop");
    const online = await upload(a.db, first);
    const seen = online.kind === "done" ? online.online.revision : null;
    const replaced = await upload(b.db, second, { asked: true, seen });
    expect(replaced).toMatchObject({ kind: "done", online: { client: "desktop", changedAt: 2000, previous: { client: "web" } } });
  });

  it("refuses the replace when the online save changed after the question showed it", async () => {
    const a = await device(1, 1000);
    const b = await device(2, 2000);
    const first = await signedIn("web");
    const second = await signedIn("desktop");
    const shown = await upload(a.db, first);
    const seen = shown.kind === "done" ? shown.online.revision : null;
    // Another device uploads while the question is open.
    writeActive(a.db, { id: a.saveId, active: null }, 3000);
    expect(await upload(a.db, first)).toMatchObject({ kind: "done" });
    const stale = await upload(b.db, second, { asked: true, seen });
    expect(stale).toMatchObject({ kind: "conflict", say: { failed: true, text: expect.stringContaining("changed again") }, online: { changedAt: 3000 } });
    expect((await second.tokens.read()).revision).toBeNull();
  });

  it("starts a new session from no sync state, so another account's older online save reads as both changed", async () => {
    const a = await device(1, 1000);
    const io = await signedIn("web");
    await upload(a.db, io);
    expect((await io.tokens.read()).revision).not.toBeNull();
    // Sam has an older online save from another device.
    const other = await device(1, 500);
    const sam = serverIo(server, { client: "desktop" });
    await signIn(sam, "google");
    await finishSignIn(sam, await browser(server, sam.opened[0] ?? "", "g-2"));
    const older = await upload(other.db, sam);
    // The first session ends; the player signs in to Sam's account on this device.
    await send(server.kit.env, "DELETE", "/session", { token: (await io.tokens.read()).token ?? "" });
    await refreshSession(io);
    expect(await io.tokens.read()).toMatchObject({ token: null, revision: null, marker: null, uploadedAt: null });
    await io.tokens.merge({ revision: "left-over", marker: "left-over", uploadedAt: 7 });
    await signIn(io, "google");
    await finishSignIn(io, await browser(server, io.opened[1] ?? "", "g-2"));
    const stored = await io.tokens.read();
    expect(stored).toMatchObject({ revision: null, marker: null, uploadedAt: null });
    const change = readDeviceChange(a.db);
    const online = older.kind === "done" ? older.online : null;
    expect(compareLatest({ deviceChangedAt: change.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: change.marker, hasSaves: change.hasSaves, online })).toMatchObject({ state: "both" });
  });

  it("reports a refusal of the server and a session that ended", async () => {
    const a = await device(1, 1000);
    const io = await signedIn("web");
    await send(server.kit.env, "DELETE", "/session", { token: (await io.tokens.read()).token ?? "" });
    expect(await upload(a.db, io)).toMatchObject({ kind: "failed", say: { failed: true } });
    expect(io.session.getState().state).toEqual({ kind: "ended" });
    const offline = serverIo(server, {
      fetch: async () => {
        throw new TypeError("offline");
      },
    });
    await offline.tokens.merge({ token: "t" });
    expect(await upload(a.db, offline)).toMatchObject({ kind: "failed", say: { text: "The account server cannot be reached. Check your connection and try again." } });
  });
});

describe("get", () => {
  it("puts the online save over this device's saves, stores its revision and marker, and starts the app again", async () => {
    const a = await device(1, 1000);
    const b = await device(2, 2000);
    const first = await signedIn("web");
    const second = await signedIn("desktop");
    await upload(a.db, first);
    const got = await get(b.db, second, { asked: true, seen: (await first.tokens.read()).revision });
    expect(got).toEqual({ kind: "done", say: { text: "Restored from the online save. The app is starting again.", failed: false } });
    expect(second.reloads).toBe(1);
    expect(saveIds(b.client)).toEqual([a.saveId]);
    const stored = await second.tokens.read();
    expect(stored.revision).toBe((await first.tokens.read()).revision);
    expect(stored.marker).toBe(readDeviceChange(b.db).marker);
  });

  it("changes nothing and asks nothing of the server without the player's answer", async () => {
    const b = await device(2, 2000);
    const io = await signedIn("desktop");
    const calls: string[] = [];
    const watched = serverIo(server, {
      tokens: io.tokens,
      fetch: async (url, init) => {
        calls.push(url);
        return io.fetch(url, init);
      },
    });
    const unasked = { asked: false } as unknown as Answered;
    expect(await get(b.db, watched, unasked)).toMatchObject({ kind: "failed", say: { text: "The app did not ask you first, so nothing was changed.", failed: true } });
    expect(calls).toEqual([]);
    expect(watched.reloads).toBe(0);
    expect(saveIds(b.client)).toEqual([b.saveId]);
  });

  it("refuses a file that is not a backup and one that does not read, and leaves the games as they are", async () => {
    const b = await device(2, 2000);
    const io = await signedIn("desktop");
    const answer = (bytes: Uint8Array) => serverIo(server, { tokens: io.tokens, fetch: async () => new Response(bytes as BodyInit, { status: 200, headers: { "x-revision": "r9", "x-changed-at": "10" } }) });
    const seen: Answered = { asked: true, seen: "r9" };
    const photo = await get(b.db, answer(new TextEncoder().encode("a holiday photo")), seen);
    expect(photo).toEqual({ kind: "failed", say: { text: "That file is not a Middle-earth Player backup.", failed: true } });
    const broken = await get(b.db, answer(new TextEncoder().encode("SQLite format 3\u0000 and then nothing a database holds")), seen);
    expect(broken.kind).toBe("failed");
    expect(saveIds(b.client)).toEqual([b.saveId]);
    expect((await io.tokens.read()).revision).toBeNull();
  });

  it("restores nothing when another device uploaded after the question was shown", async () => {
    const a = await device(1, 1000);
    const b = await device(1, 2000);
    const first = await signedIn("web");
    const third = await signedIn("phone");
    const second = await signedIn("desktop");
    const shown = await upload(a.db, first);
    const seen = shown.kind === "done" ? shown.online.revision : "";
    // The player sees `seen` on the question; another device uploads before Replace is tapped.
    writeActive(a.db, { id: a.saveId, active: null }, 5000);
    expect((await upload(a.db, third, { asked: true, seen })).kind).toBe("done");
    const got = await get(b.db, second, { asked: true, seen });
    expect(got).toMatchObject({ kind: "failed", say: { failed: true, text: expect.stringContaining("changed again") } });
    expect(second.reloads).toBe(0);
    expect(saveIds(b.client)).toEqual([b.saveId]);
    expect((await second.tokens.read()).revision).toBeNull();
  });

  it("says there is no online save when the server has none", async () => {
    const b = await device(2, 2000);
    const io = await signedIn("desktop");
    expect(await get(b.db, io, ASKED)).toMatchObject({ kind: "failed", say: { failed: true } });
    expect(saveIds(b.client)).toEqual([b.saveId]);
  });
});
