import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { SourceFile, SourceRecord } from "./fetch.ts";
import { mergeAlepBranch, packNamesOf, removeStaleBranchFiles, syncDragnCards } from "./dragncards.ts";

describe("DragnCards tables of the alep branch", () => {
  it("name their packs in the packName column", () => {
    const table = "databaseId\tname\timageUrl\tcardBack\ttype\tpackName\nx\tA\ta.jpg\tmulti\tAlly\tALeP - Children of Eorl\ny\tB\tb.jpg\tmulti\tHero\tALeP - Children of Eorl\n";
    expect([...packNamesOf(table)]).toEqual(["ALeP - Children of Eorl"]);
    expect(() => packNamesOf("databaseId\tname\n")).toThrow("packName");
  });

  it("pins the alep branch only to a record that is there, and names no other branch", async () => {
    await expect(syncDragnCards(undefined, { branch: "alep" })).rejects.toThrow("no dragncards record");
    await expect(syncDragnCards(undefined, { branch: "other" })).rejects.toThrow("only branch");
  });
});

describe("the alep branch merged into the record", () => {
  const file = (name: string, sha = "1"): SourceFile => ({ path: name, url: `https://x.test/${name}`, sha256: sha.repeat(64), bytes: 1 });
  const previous: SourceRecord = {
    id: "dragncards",
    site: "https://x.test",
    pin: { kind: "git", value: "a".repeat(40) },
    fetchedAt: "2026-01-01T00:00:00.000Z",
    files: [file("raw/dragncards/cardDb.tsv"), file("raw/dragncards/alep/tsvs/old.tsv"), file("raw/dragncards/alep/jsons/ALeP-gone.json")],
  };

  it("keeps the main pin, the main files and fetchedAt, and drops the branch files the branch no longer lists", () => {
    const merged = mergeAlepBranch(previous, [file("raw/dragncards/alep/tsvs/new.tsv", "2")]);
    expect(merged.pin).toEqual(previous.pin);
    expect(merged.fetchedAt).toBe(previous.fetchedAt);
    expect(merged.files.map((one) => one.path)).toEqual(["raw/dragncards/cardDb.tsv", "raw/dragncards/alep/tsvs/new.tsv"]);
    expect(merged.files[0]).toBe(previous.files[0]);
  });

  it("deletes a branch file from disk when the record no longer lists it, and nothing else", () => {
    const raw = mkdtempSync(path.join(tmpdir(), "alep-raw-"));
    for (const name of ["alep/tsvs/new.tsv", "alep/jsons/ALeP-gone.json", "cardDb.tsv"]) {
      mkdirSync(path.dirname(path.join(raw, "dragncards", name)), { recursive: true });
      writeFileSync(path.join(raw, "dragncards", name), "x");
    }
    const removed = removeStaleBranchFiles([file("raw/dragncards/cardDb.tsv"), file("raw/dragncards/alep/tsvs/new.tsv")], raw);
    expect(removed).toEqual(["raw/dragncards/alep/jsons/ALeP-gone.json"]);
    expect(existsSync(path.join(raw, "dragncards", "alep", "jsons", "ALeP-gone.json"))).toBe(false);
    expect(existsSync(path.join(raw, "dragncards", "alep", "tsvs", "new.tsv"))).toBe(true);
    expect(existsSync(path.join(raw, "dragncards", "cardDb.tsv"))).toBe(true);
  });
});
