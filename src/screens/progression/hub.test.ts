// The journeys the Campaigns hub reads (hub.ts): an archived progression is not one of them.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { progressionPath } from "../../campaign/progression/paths";
import { addProgression, archiveProgression, restoreProgression } from "../../campaign/progression/row";
import { readHubJourneys, readJourneys } from "./hub";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

it("leaves an archived progression out of the hub, keeps it for History, and shows it again once restored", () => {
  const user = openUser();
  const path = progressionPath("original");
  const both = addProgression(addProgression([], { id: "p1", path, sagas: false, deckList: "l1" }), { id: "p2", path, sagas: false, deckList: "l2" });
  const ids = (journeys: readonly { progression: { id: string } }[]) => journeys.map((item) => item.progression.id);
  expect(ids(readHubJourneys(user, both))).toEqual(["p1", "p2"]);
  const archived = archiveProgression(both, "p1", 5);
  expect(ids(readHubJourneys(user, archived))).toEqual(["p2"]);
  expect(ids(readJourneys(user, archived))).toEqual(["p1", "p2"]);
  expect(ids(readHubJourneys(user, restoreProgression(archived, "p1")))).toEqual(["p1", "p2"]);
});
