// The device's change signal (device-change.ts) over a migrated in-memory user.db: what moves the marker and the time, and what does not.
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { archiveSave, createSave, writeActive } from "../data/campaign-store";
import { decks, runs, settings, standaloneGames } from "../data/user-schema";
import { readDeviceChange } from "./device-change";

async function open() {
  const db = drizzleOf(openMemory());
  await migrate(db as never, migrations as never);
  return db as never as Parameters<typeof readDeviceChange>[0] & Parameters<typeof createSave>[0];
}

const putSetting = (db: Awaited<ReturnType<typeof open>>, key: string, value: unknown): void => {
  const json = value as never;
  db.insert(settings).values({ key, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
};

describe("the device's change signal", () => {
  it("has no time, no saves and a steady marker on an empty database", async () => {
    const db = await open();
    const first = readDeviceChange(db);
    expect(first.changedAt).toBeNull();
    expect(first.hasSaves).toBe(false);
    expect(readDeviceChange(db).marker).toBe(first.marker);
  });

  it("counts a deck as something a player made, and a setting alone as nothing", async () => {
    const db = await open();
    putSetting(db, "sound", { on: true });
    expect(readDeviceChange(db).hasSaves).toBe(false);
    db.insert(decks).values({ id: "d1", name: "A", heroes: [], cards: [], updatedAt: 4000 }).run();
    expect(readDeviceChange(db)).toMatchObject({ hasSaves: true, changedAt: 4000 });
  });

  it("takes the time of the last save write, and moves the marker with it", async () => {
    const db = await open();
    const save = createSave(db, "fellowship-of-the-ring", 1, { now: 1000 });
    const before = readDeviceChange(db);
    expect(before).toMatchObject({ changedAt: 1000, hasSaves: true });
    writeActive(db, { id: save.id, active: null }, 2500);
    const after = readDeviceChange(db);
    expect(after.changedAt).toBe(2500);
    expect(after.marker).not.toBe(before.marker);
  });

  it("sees archiving, which writes no updated_at", async () => {
    const db = await open();
    const save = createSave(db, "fellowship-of-the-ring", 1, { now: 1000 });
    const before = readDeviceChange(db);
    archiveSave(db, save.id, 3000);
    const after = readDeviceChange(db);
    expect(after.marker).not.toBe(before.marker);
    expect(after.changedAt).toBe(3000);
  });

  it("sees a saved deck, a star and a reorder", async () => {
    const db = await open();
    db.insert(decks).values({ id: "d1", name: "A", heroes: [], cards: [], updatedAt: 4000 }).run();
    const saved = readDeviceChange(db);
    expect(saved.changedAt).toBe(4000);
    db.update(decks).set({ favourite: true }).where(eq(decks.id, "d1")).run();
    const starred = readDeviceChange(db);
    expect(starred.marker).not.toBe(saved.marker);
    db.update(decks).set({ position: 3 }).where(eq(decks.id, "d1")).run();
    expect(readDeviceChange(db).marker).not.toBe(starred.marker);
  });

  it("sees a run and a standalone game's progress, and counts them as saves", async () => {
    const db = await open();
    db.insert(standaloneGames).values({ id: "s1", campaignId: "c", scenarioId: "x", seatCount: 1, loadout: {}, activeScenario: { intents: [] }, createdAt: 5000 }).run();
    const dealt = readDeviceChange(db);
    expect(dealt).toMatchObject({ changedAt: 5000, hasSaves: true });
    db.update(standaloneGames).set({ activeScenario: { intents: [{ type: "Pass" }, { type: "Pass" }] } }).where(eq(standaloneGames.id, "s1")).run();
    const played = readDeviceChange(db);
    expect(played.marker).not.toBe(dealt.marker);
    expect(played.changedAt).toBe(5000);
    db.insert(runs).values({ id: "r1", kind: "standalone", refId: "s1", box: "b", scenarioId: "x", result: "won", seatCount: 1, heroes: [], endedAt: 7000 }).run();
    expect(readDeviceChange(db).changedAt).toBe(7000);
  });

  it("sees a setting the player changed, with no time, and ignores the rows the app keeps about this computer", async () => {
    const db = await open();
    putSetting(db, "table", { stops: [] });
    const set = readDeviceChange(db);
    expect(set.changedAt).toBeNull();
    putSetting(db, "table", { stops: ["a"] });
    expect(readDeviceChange(db).marker).not.toBe(set.marker);
    const settled = readDeviceChange(db).marker;
    for (const key of ["update", "web", "pictures", "runs-backfill"]) putSetting(db, key, { at: Date.now(), key });
    expect(readDeviceChange(db).marker).toBe(settled);
  });
});
