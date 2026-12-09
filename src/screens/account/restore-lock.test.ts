// What a restore holds back (account/restore-lock.ts): restores run one at a time, the automatic upload never reads the database while one holds it, and a restore from a file makes the next sync ask.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { createSave } from "../data/campaign-store";
import { autoUpload } from "./auto";
import { busy, exclusively } from "./restore-lock";
import { finishSignIn, signIn } from "./sign-in-run";
import { upload } from "./sync-run";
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
  const client = openMemory();
  const db = drizzleOf(client);
  await migrate(db as never, migrations as never);
  const save = createSave(db as never, "fellowship-of-the-ring", 1, { now });
  return { client, db: db as never as Db, saveId: save.id };
}

async function signedIn(): Promise<TestIo> {
  const io = serverIo(server, { client: "phone" });
  await signIn(io, "google");
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", "g-1"));
  return io;
}

describe("exclusively", () => {
  it("runs one piece at a time, in order, and says busy while one holds or waits", async () => {
    const order: string[] = [];
    let release!: () => void;
    const first = exclusively(async () => {
      order.push("first start");
      await new Promise<void>((resolve) => (release = resolve));
      order.push("first end");
    });
    const second = exclusively(async () => void order.push("second"));
    await Promise.resolve();
    expect(busy()).toBe(true);
    release();
    await Promise.all([first, second]);
    expect(order).toEqual(["first start", "first end", "second"]);
    expect(busy()).toBe(false);
  });

  it("goes on after a piece that throws", async () => {
    await expect(exclusively(async () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    expect(await exclusively(async () => "next")).toBe("next");
    expect(busy()).toBe(false);
  });
});

describe("the automatic upload during a restore", () => {
  it("makes no request and sends nothing while a restore holds the database", async () => {
    const a = await device(1000);
    const io = await signedIn();
    expect((await upload(a.db, io)).kind).toBe("done");
    await io.tokens.merge({ auto: true, uploadedAt: null });
    const calls: string[] = [];
    const real = io.fetch;
    io.fetch = async (url, init) => (calls.push(init.method), real(url, init));
    let release!: () => void;
    const restoring = exclusively(() => new Promise<void>((resolve) => (release = resolve)));
    expect(await autoUpload(a.db, io)).toBe("busy");
    expect(calls).toEqual([]);
    release();
    await restoring;
    expect(await autoUpload(a.db, io)).toBe("idle");
  });

  it("makes the player's own upload wait for a restore, so it never reads half a database", async () => {
    const a = await device(1000);
    const io = await signedIn();
    const calls: string[] = [];
    const real = io.fetch;
    io.fetch = async (url, init) => (calls.push(init.method), real(url, init));
    let release!: () => void;
    const restoring = exclusively(() => new Promise<void>((resolve) => (release = resolve)));
    const uploading = upload(a.db, io);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual([]);
    release();
    await restoring;
    expect((await uploading).kind).toBe("done");
    expect(calls).toContain("PUT");
  });
});
