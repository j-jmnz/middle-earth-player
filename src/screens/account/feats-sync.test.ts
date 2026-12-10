// The feats across two devices through the real account server (feats-run.ts, sync-run.ts, auto.ts): both hold every feat after a sync, whichever save the player keeps, with the
// earlier date of each, and a feat earned on the device is never lost to the save the player took.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { send } from "../../../accounts/test-kit";
import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { printedKey } from "../../campaign/achievements/judge";
import { createSave } from "../data/campaign-store";
import { shareableFeats } from "../data/feat-merge";
import { feats } from "../data/user-schema";
import { autoUpload } from "./auto";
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

const A = "the-road-goes-ever-on";
const B = "a-light-in-dark-places";
const C = "onward";

async function device(now: number, earned: { id: string; earnedAt: number }[]) {
  const db = drizzleOf(openMemory());
  await migrate(db as never, migrations as never);
  createSave(db as never, "fellowship-of-the-ring", 1, { now });
  for (const row of earned) (db as never as { insert: (table: typeof feats) => { values: (row: unknown) => { run: () => void } } }).insert(feats).values({ ...row, runId: null }).run();
  return db as never as Parameters<typeof upload>[0];
}

async function signedIn(client: string): Promise<TestIo> {
  const io = serverIo(server, { client });
  await signIn(io, "google");
  await finishSignIn(io, await browser(server, io.opened[0] ?? "", "g-1"));
  return io;
}

const held = (db: Parameters<typeof upload>[0]): string[] => shareableFeats(db).map((row) => row.id).sort();
const dates = (db: Parameters<typeof upload>[0]): Record<string, number> => Object.fromEntries(shareableFeats(db).map((row) => [row.id, row.earnedAt]));
const T = Date.UTC(2026, 10, 1);

describe("two devices that earned different feats", () => {
  it("both hold all of them after the device's save was kept (upload on each)", async () => {
    const phone = await device(1000, [{ id: A, earnedAt: T }]);
    const web = await device(2000, [{ id: B, earnedAt: T + 5 }]);
    const phoneIo = await signedIn("phone");
    const webIo = await signedIn("web");
    const first = await upload(phone, phoneIo);
    expect(first.kind).toBe("done");
    // The second device's save is refused (the online save changed), but its feats still met the account's.
    expect((await upload(web, webIo)).kind).toBe("conflict");
    expect(held(web)).toEqual([A, B].sort());
    // The first device meets them at its next sync.
    await syncFeats(phone, phoneIo);
    expect(held(phone)).toEqual([A, B].sort());
  });

  it("both hold all of them after the online save was kept (get), and the device's own feat survives the restore", async () => {
    const phone = await device(1000, [{ id: A, earnedAt: T }]);
    const web = await device(2000, [{ id: B, earnedAt: T + 5 }]);
    const phoneIo = await signedIn("phone");
    const webIo = await signedIn("web");
    const done = await upload(phone, phoneIo);
    const seen = done.kind === "done" ? done.online.revision : null;
    const got = await get(web, webIo, { asked: true, seen });
    expect(got.kind).toBe("done");
    // The restored file holds the phone's feat; the web's own feat, which no upload carried, is kept and sent.
    expect(held(web)).toEqual([A, B].sort());
    await syncFeats(phone, phoneIo);
    expect(held(phone)).toEqual([A, B].sort());
  });

  it("keeps the earlier date of a feat both earned", async () => {
    const phone = await device(1000, [{ id: C, earnedAt: T + 900 }]);
    const web = await device(2000, [{ id: C, earnedAt: T }]);
    const phoneIo = await signedIn("phone");
    const webIo = await signedIn("web");
    await syncFeats(web, webIo);
    await syncFeats(phone, phoneIo);
    expect(dates(phone)).toEqual({ [C]: T });
    expect(dates(web)).toEqual({ [C]: T });
  });

  it("meets in the automatic upload even when the saves need none, once in an interval", async () => {
    const phone = await device(1000, [{ id: A, earnedAt: T }]);
    const web = await device(2000, [{ id: B, earnedAt: T + 5 }]);
    const phoneIo = await signedIn("phone");
    const webIo = await signedIn("web");
    await upload(phone, phoneIo);
    expect(held(web)).toEqual([B]);
    await webIo.tokens.merge({ auto: true });
    // The web's save is its own and the online save is another's: nothing uploads, the feats still cross.
    expect(await autoUpload(web, webIo)).toBe("feats");
    expect(held(web)).toEqual([A, B].sort());
  });
});

describe("what crosses", () => {
  it("sends no printed achievement and no unknown id, and stores no run or save name", async () => {
    const db = await device(1000, [{ id: A, earnedAt: T }, { id: printedKey("a-line@some-save"), earnedAt: T }, { id: "an-unknown-feat", earnedAt: T }]);
    const io = await signedIn("phone");
    expect(await syncFeats(db, io)).toBe(true);
    expect(server.kit.db.rows<{ feat_id: string }>("SELECT feat_id FROM feats").map((row) => row.feat_id)).toEqual([A]);
  });

  it("changes nothing and says nothing when the server is out of reach or refuses", async () => {
    const db = await device(1000, [{ id: A, earnedAt: T }]);
    const io = await signedIn("phone");
    io.fetch = async () => {
      throw new Error("offline");
    };
    expect(await syncFeats(db, io)).toBe(false);
    expect(held(db)).toEqual([A]);
    expect((await io.tokens.read()).featsAt).toBeNull();
  });

  it("takes nothing from an answer that is not feat rows", async () => {
    const db = await device(1000, []);
    const io = await signedIn("phone");
    const real = io.fetch;
    io.fetch = async (url, init) => (url.endsWith("/feats") ? new Response(JSON.stringify({ feats: [{ id: A, earnedAt: "x" }] })) : real(url, init));
    expect(await syncFeats(db, io)).toBe(false);
    expect(held(db)).toEqual([]);
  });

  it("is refused for a session the server ended, and the session ends here", async () => {
    const db = await device(1000, [{ id: A, earnedAt: T }]);
    const io = await signedIn("phone");
    await send(server.kit.env, "DELETE", "/session", { token: (await io.tokens.read()).token ?? "" });
    expect(await syncFeats(db, io)).toBe(false);
    expect(io.session.getState().state).toEqual({ kind: "ended" });
  });
});
