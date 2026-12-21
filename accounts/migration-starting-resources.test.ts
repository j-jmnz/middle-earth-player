// The migration of the Starting resources house rule at an online table (migrations/0016_starting_resources.sql): a row written before it reads as a table as printed, and the column takes a number from 1 to 3 only.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

const DIR = path.join(import.meta.dirname, "migrations");
const NAMES = readdirSync(DIR).sort();
const AFTER = NAMES.indexOf("0016_starting_resources.sql");

/** A database with the migrations before the column, one open room written then, and the column's migration run after it. */
function migrated(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  for (const name of NAMES.slice(0, AFTER)) db.exec(readFileSync(path.join(DIR, name), "utf8"));
  db.exec("INSERT INTO accounts (id, created_at) VALUES ('a', 1)");
  db.exec("INSERT INTO rooms (code, state, is_public, scenario_id, difficulty, host_connected, heroes, threat, open_hands, spectators, engine, announce, created_at, updated_at) VALUES ('old', 'open', 1, 'a-knife-in-the-dark', 'Normal', 1, '[]', null, 0, 0, 27, 0, 1, 1)");
  db.exec(readFileSync(path.join(DIR, NAMES[AFTER] ?? ""), "utf8"));
  return db;
}

describe("0016_starting_resources.sql", () => {
  it("leaves a room written before it as a table as printed", () => {
    const db = migrated();
    expect(db.prepare("SELECT starting_resources AS n FROM rooms WHERE code = 'old'").get()).toEqual({ n: null });
  });

  it("takes a number from 1 to 3 and refuses any other", () => {
    const db = migrated();
    const set = (value: number | null): void => void db.prepare("UPDATE rooms SET starting_resources = ? WHERE code = 'old'").run(value);
    for (const ok of [1, 2, 3, null]) expect(() => set(ok)).not.toThrow();
    for (const bad of [0, 4, -1]) expect(() => set(bad), String(bad)).toThrow();
  });
});
