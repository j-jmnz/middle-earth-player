// Rules: docs/agents/effect-authoring.md (Readings the review catches). A flag a family declares (`flags` in src/catalog/families) is read: a string literal in the rules, play or campaign code names it, or a record
// holds a `flag` condition on it (a marker one record sets and another reads). A flag nothing reads is an effect that does nothing; Challenge of the Wainriders' review found three (race, wainridersAdvance, circuitEnds).
// A comment or a rule id in a comment is no read. Reads the sources, not a game.
import { readFileSync } from "node:fs";

import ts from "typescript";
import { describe, expect, it } from "vitest";

import { FAMILY_FLAGS } from "../../src/catalog/families/index.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import { tracked } from "./tracked.ts";

// A flag with no reader, with the reason. Empty today: a new entry needs a reason and a plan to read it.
const UNREAD: Readonly<Record<string, string>> = {};

/** The text of every string literal in a source file: comments and identifiers are not read. */
export function literalsOf(source: string): Set<string> {
  const found = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) found.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile("source.ts", source, ts.ScriptTarget.Latest, true));
  return found;
}

/** The flags a value holds a `flag` condition on, at any depth (the keys may come in any order). */
export function flagConditionsOf(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) flagConditionsOf(item, into);
  else if (value != null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.kind === "flag" && typeof record.stat === "string") into.add(record.stat);
    for (const inner of Object.values(record)) flagConditionsOf(inner, into);
  }
  return into;
}

/** Whether a source's text can hold a literal that names one of `flags`: a word of the file is one, or a flag that is not one word is in its text. */
function mayName(source: string, flags: ReadonlySet<string>): boolean {
  for (const word of source.match(/[A-Za-z_$][\w$]*/g) ?? []) if (flags.has(word)) return true;
  for (const flag of flags) if (!/^[A-Za-z_$][\w$]*$/.test(flag) && source.includes(flag)) return true;
  return false;
}

/**
 * The declared flags that neither a string literal of the code nor a `flag` condition of a record names. A source is parsed only when it may name a flag still unread
 * (`mayName`): a literal that names a flag holds its text, so the parse, the slow part, stays on the files that can.
 */
export function unreadFlags(flags: readonly string[], sources: readonly string[], records: readonly unknown[]): string[] {
  const conditioned = flagConditionsOf(records);
  const unread = new Set([...new Set(flags)].filter((flag) => !conditioned.has(flag)));
  for (const source of sources) {
    if (unread.size === 0) break;
    if (!mayName(source, unread)) continue;
    for (const literal of literalsOf(source)) unread.delete(literal);
  }
  return [...unread].sort();
}

describe("unreadFlags", () => {
  const record = { id: "x:constant:1", instructions: [{ verb: "ModifyStat", stat: "marker", amount: 1 }] };

  it("fails a flag a record sets and only a comment or a rule id names", () => {
    expect(unreadFlags(["marker", "vom"], ["// marker is read here, see vom.race-keyword\nconst x = 1;"], [record])).toEqual(["marker", "vom"]);
  });

  it("reads a flag that is not one word", () => {
    expect(unreadFlags(["a-b"], ['const x = "a-b";'], [])).toEqual([]);
    expect(unreadFlags(["a-b"], ["// a-b"], [])).toEqual(["a-b"]);
  });

  it("passes a flag a string literal names, or a record reads with a flag condition in any key order", () => {
    expect(unreadFlags(["marker"], ['flagged(state, id, "marker");'], [record])).toEqual([]);
    expect(unreadFlags(["marker"], [], [record, { condition: { stat: "marker", holder: "self", kind: "flag" } }])).toEqual([]);
  });
});

describe("the flags the families declare", () => {
  it("are each read by engine code or by a record's flag condition", () => {
    const files = tracked(["src/rules", "src/play", "src/campaign"]).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
    const found = unreadFlags([...FAMILY_FLAGS], files.map((file) => readFileSync(file, "utf8")), EFFECTS);
    expect(found.filter((flag) => UNREAD[flag] == null), "a flag nothing reads").toEqual([]);
    expect(Object.keys(UNREAD).filter((flag) => !found.includes(flag)), "stale entries").toEqual([]);
  });
});
