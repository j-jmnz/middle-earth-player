// What a restore from a file does for the online save (online-save/restore.ts, account/file-restore.ts): the next sync asks, and nothing is stored for a player who never signed in.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../../test/harness/sqlite-async";
import { readOnline } from "../../account/api";
import { autoUpload } from "../../account/auto";
import { readDeviceChange } from "../../account/device-change";
import { afterFileRestore } from "../../account/file-restore";
import { compareLatest } from "../../account/latest";
import { finishSignIn, signIn } from "../../account/sign-in-run";
import { upload } from "../../account/sync-run";
import { browser, serverIo, startServer, stopServer, type Server } from "../../account/test-server";
import type { TestIo } from "../../account/test-io";
import { createSave } from "../../data/campaign-store";
import { exportBackup } from "../web/backup-db";
import { restore as phoneRestore, type PhoneIo } from "../phone-backup-run";
import { guardFileRestore } from "./restore";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../../test/harness/sqlite-async")).drizzleOf }));
// The guard makes the device's own io; the test gives it the one it has signed in.
const held: { io: TestIo | null } = { io: null };
vi.mock("../../account/device-io", () => ({ deviceIo: () => held.io }));

let server: Server;
beforeEach(() => {
  server = startServer();
});
afterEach(stopServer);

type Db = Parameters<typeof upload>[0];

async function device(now: number) {
  const db = drizzleOf(openMemory());
  await migrate(db as never, migrations as never);
  createSave(db as never, "fellowship-of-the-ring", 1, { now });
  return db as never as Db;
}

async function signedIn(): Promise<TestIo> {
  const io = serverIo(server, { client: "phone" });
  await signIn(io, "google");
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", "g-1"));
  held.io = io;
  return io;
}

describe("a restore from a file", () => {
  it("makes the next sync ask: the stored revision and marker go, and the automatic upload sends nothing", async () => {
    const a = await device(1000);
    const io = await signedIn();
    await upload(a, io);
    await io.tokens.merge({ auto: true, uploadedAt: null });
    // The player restores an older backup file: the device's saves are not what it last synced.
    const phone: PhoneIo = { hand: async () => "saved", pick: async () => null, reload: () => undefined };
    const backup = await device(500);
    const file = { bytes: await exportBackup(backup), name: "old.backup" };
    expect(await guardFileRestore((afterRestore) => phoneRestore(a, file, phone, afterRestore), true)).toMatchObject({ failed: false });
    const stored = await io.tokens.read();
    expect(stored).toMatchObject({ revision: null, marker: null, token: expect.any(String), auto: true });
    const change = readDeviceChange(a);
    const online = await readOnline(io);
    expect(compareLatest({ deviceChangedAt: change.changedAt, syncedRevision: stored.revision, syncedMarker: stored.marker, marker: change.marker, hasSaves: change.hasSaves, online: online.ok ? online.value.save : null })).toMatchObject({ state: "both" });
    expect(await autoUpload(a, io)).toBe("idle");
  });

  it("stores nothing for a player who is not signed in, and does nothing while the account server is not live", async () => {
    const io = serverIo(server, { client: "phone" });
    await afterFileRestore(io);
    expect(io.kept.value).toBeNull();
    const steps: unknown[] = [];
    await guardFileRestore(async (afterRestore) => void steps.push(afterRestore), false);
    expect(steps).toEqual([undefined]);
  });
});
