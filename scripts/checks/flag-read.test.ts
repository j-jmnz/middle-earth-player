// Rules: docs/agents/effect-authoring.md (Readings the review catches). A flag a family declares (`flags` in src/catalog/families) is read: the rules, the play code or the campaign code
// names it, or a record holds a `flag` condition on it (a marker one record sets and another reads). A flag nothing reads is an effect that does nothing; Challenge of the Wainriders' review
// found one a record held. Reads the sources, not a game.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { FAMILY_FLAGS } from "../../src/catalog/families/index.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { tracked } from "./tracked.ts";

// A flag with no reader, with the reason. Empty today: a new entry needs a reason and a plan to read it.
const UNREAD: Readonly<Record<string, string>> = {};

const code = tracked(["src/rules", "src/play", "src/campaign"]).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file)).map((file) => readFileSync(file, "utf8")).join("\n");
const recordConditions = JSON.stringify(EFFECTS);

function unreadFlags(): string[] {
  const named = (flag: string): boolean => new RegExp(`["'\`]${flag}["'\`]|[.]${flag}\\b`).test(code);
  const conditioned = (flag: string): boolean => recordConditions.includes(`"kind":"flag","stat":"${flag}"`);
  return [...new Set(FAMILY_FLAGS)].filter((flag) => !named(flag) && !conditioned(flag)).sort();
}

describe("the flags the families declare", () => {
  it("are each read by engine code or by a record's flag condition", () => {
    const found = unreadFlags();
    expect(found.filter((flag) => UNREAD[flag] == null), "a flag nothing reads").toEqual([]);
    expect(Object.keys(UNREAD).filter((flag) => !found.includes(flag)), "stale entries").toEqual([]);
  });
});
