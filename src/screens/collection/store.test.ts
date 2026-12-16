// The collection in user.db (src/screens/collection/store.ts): no row is everything owned, each change is written back, and a row
// that cannot be read neither stops the app nor swallows the next change.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { DEFAULT_SETTINGS, restoreDefaults, tableSettings } from "../../ui/table-settings";
import { bindTableSettings } from "../settings/store";
import { parseCollections } from "../../catalog/collections";
import { bindCollection, collectionStore, readCollection, readCollections, readFanMadeOn } from "./store";

// react-native does not load in Node. The settings store reads the screen from it for a profile with no stored interface size (settings/device-scale.ts):
// a computer's here, as in store.canvaskit.test.ts, so every file of a worker gives the same one.
vi.mock("react-native", () => ({ Dimensions: { get: () => ({ width: 1920, height: 1080 }) } }));

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, user: drizzle(sqlite) };
}

afterEach(() => {
  collectionStore.getState().hydrate(parseCollections(null));
  collectionStore.getState().setPackPublishers(new Map());
  tableSettings.getState().hydrate(DEFAULT_SETTINGS);
});

describe("collection in user.db", () => {
  it("owns everything with no row, and writes each change back", () => {
    const { user } = openUser();
    const warnings: string[] = [];
    const stop = bindCollection(user, (message) => warnings.push(message));
    expect(collectionStore.getState().notOwned).toEqual([]);
    collectionStore.getState().switchPacks(["WoE", "TLR"], false);
    expect(readCollection(user)).toEqual(["TLR", "WoE"]);
    collectionStore.getState().switchPacks(["TLR"], true);
    expect(readCollection(user)).toEqual(["WoE"]);
    stop();
    expect(warnings).toEqual([]);
  });

  it("loads a stored row", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('collection', '{"notOwned":["Core"]}')`);
    const stop = bindCollection(user, () => {});
    expect(collectionStore.getState().notOwned).toEqual(["Core"]);
    stop();
  });

  it("owns everything when the row cannot be read, says so, and saves the next change over it", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('collection', 'not json')`);
    const warnings: string[] = [];
    const stop = bindCollection(user, (message) => warnings.push(message));
    expect(collectionStore.getState().notOwned).toEqual([]);
    collectionStore.getState().switchPacks(["Core"], false);
    expect(readCollection(user)).toEqual(["Core"]);
    stop();
    expect(warnings).toHaveLength(1);
  });

  // A fan-made set starts off, so the row keeps the packs switched on; a row with none keeps the top-level shape every older build reads.
  it("keeps the fan-made packs that are on beside the official packs that are off, and tells which publishers have a set on", () => {
    const { sqlite, user } = openUser();
    const stop = bindCollection(user, () => {}, new Map([["CoE", "alep"]]));
    expect(collectionStore.getState().fanMadeOn).toEqual([]);
    expect(collectionStore.getState().publishersOn.size).toBe(0);
    collectionStore.getState().switchPacks(["Core"], false);
    expect(sqlite.prepare("select value from settings where key = 'collection'").get()).toEqual({
      value: '{"notOwned":["Core"],"active":"main","collections":[{"id":"main","name":"My collection","notOwned":["Core"],"fanMadeOn":[]}]}',
    });
    const before = collectionStore.getState().publishersOn;
    collectionStore.getState().switchFanMade(["CoE"], true);
    expect(readFanMadeOn(user)).toEqual(["CoE"]);
    expect(readCollection(user)).toEqual(["Core"]);
    expect([...collectionStore.getState().publishersOn]).toEqual(["alep"]);
    collectionStore.getState().switchFanMade(["CoE"], false);
    expect(collectionStore.getState().publishersOn).toBe(before);
    expect(sqlite.prepare("select value from settings where key = 'collection'").get()).toEqual({
      value: '{"notOwned":["Core"],"active":"main","collections":[{"id":"main","name":"My collection","notOwned":["Core"],"fanMadeOn":[]}]}',
    });
    stop();
  });

  it("loads the fan-made packs of a stored row", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('collection', '{"notOwned":[],"fanMadeOn":["CoE"]}')`);
    const stop = bindCollection(user, () => {}, new Map([["CoE", "alep"]]));
    expect(collectionStore.getState().fanMadeOn).toEqual(["CoE"]);
    expect([...collectionStore.getState().publishersOn]).toEqual(["alep"]);
    stop();
  });

  it("is left alone by Reset all settings", () => {
    const { user } = openUser();
    const stopCollection = bindCollection(user, () => {});
    const stopSettings = bindTableSettings(user, () => {});
    collectionStore.getState().switchPacks(["Core"], false);
    tableSettings.getState().update(restoreDefaults(tableSettings.getState().settings));
    expect(readCollection(user)).toEqual(["Core"]);
    stopSettings();
    stopCollection();
  });

  it("reads an older row as one collection and keeps the active one's switches at the top level", () => {
    const { sqlite, user } = openUser();
    sqlite.exec(`INSERT INTO settings (key, value) VALUES ('collection', '{"notOwned":["Core"]}')`);
    const stop = bindCollection(user, () => {});
    expect(collectionStore.getState().collections).toEqual([{ id: "main", name: "My collection", notOwned: ["Core"], fanMadeOn: [] }]);
    // A new collection starts with what the screen gives it and becomes active; the pool reads it, the first keeps its switches.
    collectionStore.getState().add("c2", "Progression", ["Core", "HfG"]);
    collectionStore.getState().switchPacks(["Core"], true);
    expect(collectionStore.getState().notOwned).toEqual(["HfG"]);
    expect(readCollection(user)).toEqual(["HfG"]);
    expect(readCollections(user)).toEqual({
      active: "c2",
      collections: [
        { id: "main", name: "My collection", notOwned: ["Core"], fanMadeOn: [] },
        { id: "c2", name: "Progression", notOwned: ["HfG"], fanMadeOn: [] },
      ],
    });
    collectionStore.getState().choose("main");
    expect(collectionStore.getState().notOwned).toEqual(["Core"]);
    expect(readCollection(user)).toEqual(["Core"]);
    collectionStore.getState().rename("c2", "One core set");
    // Removing the active one makes the first one left active; the last one is kept.
    collectionStore.getState().remove("main");
    expect(collectionStore.getState().active).toBe("c2");
    expect(collectionStore.getState().notOwned).toEqual(["HfG"]);
    collectionStore.getState().remove("c2");
    expect(readCollections(user).collections.map((item) => item.name)).toEqual(["One core set"]);
    stop();
  });
});
