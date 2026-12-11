// The printed achievements across the account (feats-run.ts, sync-run.ts, auto.ts): the save the player keeps decides the account's set. An accepted upload sends the device's set, which replaces the
// account's (an untick leaves); a get merges the online save's ticks into the device's, as it does feats, and sends the result; a merge on its own sends none; the account's set is never taken back onto the device.
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import drizzleMigrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { printedKey } from "../../campaign/achievements/judge";
import { createSave } from "../data/campaign-store";
import { shareablePrinted } from "../data/feat-merge";
import { feats } from "../data/user-schema";
import { readDeviceChange } from "./device-change";
import { syncFeats } from "./feats-run";
import { finishSignIn, signIn } from "./sign-in-run";
import { get, upload } from "./sync-run";
import { browser, serverIo, startServer, stopServer, type Server } from "./test-server";
import type { TestIo } from "./test-io";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../test/harness/sqlite-async")).drizzleOf }));

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

const P1 = "ered-mithrin.see-no-evil";
const P2 = "ered-mithrin.back-to-the-beginning";
const T = Date.UTC(2026, 10, 1);
type Db = Parameters<typeof upload>[0];

async function device(now: number, ticks: { key: string; at: number }[]): Promise<Db> {
  const db = drizzleOf(openMemory());
  await migrate(db as never, drizzleMigrations as never);
  createSave(db as never, "fellowship-of-the-ring", 1, { now });
  for (const tick of ticks) (db as never as { insert: (table: typeof feats) => { values: (row: unknown) => { run: () => void } } }).insert(feats).values({ id: tick.key, earnedAt: tick.at, runId: null }).run();
  return db as never as Db;
}

async function signedIn(client: string): Promise<TestIo> {
  const io = serverIo(server, { client });
  await signIn(io, "google");
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", "g-1"));
  return io;
}

const online = (): string[] => server.kit.db.rows<{ printed_id: string }>("SELECT printed_id FROM printed_ticks ORDER BY printed_id").map((row) => row.printed_id);
const untick = (db: Db, key: string): void => void (db as never as { delete: (table: typeof feats) => { where: (clause: unknown) => { run: () => void } } }).delete(feats).where(eq(feats.id, key)).run();

describe("the account's printed achievements follow the save the player keeps", () => {
  it("an accepted upload replaces the account's set with the device's, so an untick leaves the server", async () => {
    const db = await device(1000, [{ key: printedKey(P1), at: T }, { key: printedKey(P2), at: T + 1 }]);
    const io = await signedIn("phone");
    expect((await upload(db, io)).kind).toBe("done");
    expect(online()).toEqual([P1, P2].sort());
    // The same achievement ticked in two saves is one row, with the earliest time.
    expect(shareablePrinted(db)).toEqual([{ id: P1, tickedAt: T }, { id: P2, tickedAt: T + 1 }]);
    untick(db, printedKey(P1));
    expect((await upload(db, io)).kind).toBe("done");
    expect(online()).toEqual([P2]);
    untick(db, printedKey(P2));
    expect((await upload(db, io)).kind).toBe("done");
    expect(online()).toEqual([]);
  });

  it("a merge on its own sends no tick, so a device that is not the chosen one cannot empty the account's set", async () => {
    const first = await device(1000, [{ key: printedKey(P1), at: T }]);
    const second = await device(2000, []);
    const firstIo = await signedIn("phone");
    const secondIo = await signedIn("web");
    await upload(first, firstIo);
    expect(await syncFeats(second, secondIo)).toBe(true);
    expect(online()).toEqual([P1]);
    // The upload of the second device is refused (the online save is another's), and sends no tick either.
    expect((await upload(second, secondIo)).kind).toBe("conflict");
    expect(online()).toEqual([P1]);
    expect(shareablePrinted(second)).toEqual([]);
  });

  it("a get merges the online save's ticks into the device's, as it merges feats, and the account's set becomes what the device then holds", async () => {
    const phone = await device(1000, [{ key: printedKey(P1), at: T }]);
    const web = await device(2000, [{ key: printedKey(P2), at: T + 5 }]);
    const phoneIo = await signedIn("phone");
    const webIo = await signedIn("web");
    const done = await upload(phone, phoneIo);
    expect(online()).toEqual([P1]);
    const got = await get(web, webIo, { asked: true, seen: done.kind === "done" ? done.online.revision : null });
    expect(got.kind).toBe("done");
    expect(shareablePrinted(web).map((row) => row.id)).toEqual([P1, P2]);
    expect(online()).toEqual([P1, P2].sort());
    // Nothing came back onto the phone: the account's set is never taken onto a device.
    expect(shareablePrinted(phone).map((row) => row.id)).toEqual([P1]);
  });

  it("a tick moves the device's change marker, and an untick moves it back", async () => {
    const db = await device(1000, []);
    const bare = readDeviceChange(db).marker;
    expect(bare).toContain("ticks=0,0");
    const ticked = await device(1000, [{ key: printedKey(P1), at: T }]);
    expect(readDeviceChange(ticked).marker).toContain("ticks=1");
    expect(readDeviceChange(ticked).marker).not.toBe(bare);
    expect(readDeviceChange(await device(1000, [])).marker).toBe(bare);
  });

  it("compares a marker stored before the ticks were read without them, so the update alone is no change", async () => {
    const ticked = await device(1000, [{ key: printedKey(P1), at: T }]);
    // The marker the device stored with the version before this one: the whole form without its ticks part.
    const before = readDeviceChange(ticked).marker.split(";").filter((part) => !part.startsWith("ticks=")).join(";");
    expect(readDeviceChange(ticked, before).marker).toBe(before);
    // A marker stored after the update has the part, and a tick since then moves it.
    const stored = readDeviceChange(ticked).marker;
    expect(readDeviceChange(ticked, stored).marker).toBe(stored);
    (ticked as never as { insert: (table: typeof feats) => { values: (row: unknown) => { run: () => void } } }).insert(feats).values({ id: printedKey(P2), earnedAt: T + 1, runId: null }).run();
    expect(readDeviceChange(ticked, stored).marker).not.toBe(stored);
    // A device with no tick when it stored, and a tick since: the stored marker has the part (0 ticks), so the tick reads as a change.
    const bare = await device(1000, []);
    const storedBare = readDeviceChange(bare).marker;
    (bare as never as { insert: (table: typeof feats) => { values: (row: unknown) => { run: () => void } } }).insert(feats).values({ id: printedKey(P1), earnedAt: T, runId: null }).run();
    expect(readDeviceChange(bare, storedBare).marker).not.toBe(storedBare);
  });
});
