// The rulings ledger (docs/agents/card-audit.md, Rulings ledger): each item of data/rulings/index.json that names a card with an
// effect record is read against the game (data/rulings/readings.json) or is in the backlog of items not read yet
// (data/rulings/backlog.json). The backlog only becomes shorter: an item a new card or a new sync brings is read, not added to it,
// which the comparison with the merge base with origin/main holds.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../src/effects/index.ts";
import { ROOT } from "../paths.ts";
import { openDataDatabase } from "../query.ts";
import { loadRulingBacklog, loadRulingReadings, loadRulingsIndex } from "./store.ts";

const index = loadRulingsIndex();
const readings = loadRulingReadings();
const backlog = loadRulingBacklog();
const byId = new Map(index.items.map((item) => [item.id, item]));
const read = new Set(readings.map((reading) => reading.id));
const withRecord = new Set(EFFECTS.map((effect) => effect.cardCode));
/** The items the game can get wrong: they name a card that has an effect record. */
const live = index.items.filter((item) => item.cards.some((code) => withRecord.has(code))).map((item) => item.id);


// The backlog at the merge base with origin/main, or null when git, the base or the file there is absent (a shallow checkout).
function backlogAtBase(): string[] | null {
  try {
    const git = (...args: string[]) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 24 });
    return JSON.parse(git("show", `${git("merge-base", "HEAD", "origin/main").trim()}:data/rulings/backlog.json`)) as string[];
  } catch {
    return null;
  }
}

/** True when the text names the item's number, not a longer number that holds it (2.10 in 12.10 or 2.100). */
const cites = (text: string, id: string) => new RegExp(`(?<![\\d.])${id.replace(".", "\\.")}(?!\\.?\\d)`).test(text);

describe("the rulings ledger", () => {
  it("tells an item's number from a longer one", () => {
    expect([cites("ALeP 3.296)", "3.296"), cites("item 2.10.", "2.10"), cites("12.10", "2.10"), cites("2.100", "2.10"), cites("v2.10.3", "2.10")]).toEqual([true, true, false, false, false]);
  });

  it("has a reading, or a place in the backlog, for each item that names a card with a record", () => {
    const listed = new Set(backlog);
    const unread = live.filter((id) => !read.has(id) && !listed.has(id));
    expect(unread, "read each item against the game and add its row to data/rulings/readings.json (pnpm effects render <codes> --rulings prints it); do not add it to the backlog").toEqual([]);
  });

  it("keeps in the backlog only items that are still unread", () => {
    const liveIds = new Set(live);
    const stale = backlog.filter((id) => read.has(id) || !liveIds.has(id));
    expect(stale, "these are read, or name no card with a record now: delete them from data/rulings/backlog.json").toEqual([]);
    expect(new Set(backlog).size).toBe(backlog.length);
  });

  it("adds no item to the backlog", (context) => {
    const before = backlogAtBase();
    if (!before) context.skip("no backlog at the merge base with origin/main (a shallow checkout)");
    const was = new Set(before);
    expect(backlog.filter((id) => !was.has(id)), "the backlog only becomes shorter: read these items and write their rows").toEqual([]);
  });

  it("gives each reading one of the two statuses, with its test or its reason", () => {
    const rows: readonly Record<string, unknown>[] = readings;
    const bad = rows.filter((row) => !(row.status === "agrees" && typeof row.test === "string") && !(row.status === "not-applicable" && typeof row.reason === "string")).map((row) => row.id);
    expect(bad).toEqual([]);
  });

  it("reads the item text the index pins", () => {
    const changed = readings.filter((reading) => byId.get(reading.id)?.sha256 !== reading.sha256).map((reading) => reading.id);
    expect(changed, "the item is gone or its text changed on the page: read it again and set the row's sha256 to the index's").toEqual([]);
    expect(read.size).toBe(readings.length);
  });

  it("names, for an item the game agrees with, a test that cites the item", () => {
    const missing = readings.flatMap((reading) => {
      if (reading.status !== "agrees") return [];
      const file = path.join(ROOT, reading.test);
      return /\.test\.tsx?$/.test(reading.test) && existsSync(file) && cites(readFileSync(file, "utf8"), reading.id) ? [] : [`${reading.id}: ${reading.test}`];
    });
    expect(missing, "the test file must exist and name the item's number beside the case it plays").toEqual([]);
  });

  it("says why an item cannot be tested", () => {
    const bare = readings.filter((reading) => reading.status === "not-applicable" && reading.reason.trim().length < 20).map((reading) => reading.id);
    expect(bare).toEqual([]);
  });

  it("gives the query table each item's reading, null while it is unread", () => {
    const rows = openDataDatabase().prepare("select distinct id, reading from rulings").all() as { id: string; reading: string | null }[];
    const status = new Map(readings.map((reading) => [reading.id, reading.status as string]));
    expect(rows.length).toBe(index.items.length);
    expect(rows.filter((row) => row.reading !== (status.get(row.id) ?? null))).toEqual([]);
  });
});
