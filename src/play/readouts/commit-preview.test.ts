// Rules: rr.step-3-2, rr.constant-ability, rr.modifiers (data/rules/entries.json); ledger lines 02055:A:1, 145013:A:2, 04015:A:1,
// 04016:A:1, 132040:A:3, 308030:A:1, 05049:A:1. The numbers shown while characters are picked for the quest are the ones the table
// holds once they are committed (rules/quest/commit-preview.ts), and reading them changes nothing.
import { describe, expect, it } from "vitest";

import { idOf, send, start, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import { committedWillpower, stagingThreat } from "../../rules/quest/quest.ts";
import { commitSheet } from "../choice/bar-sheets.ts";
import type { SheetNames } from "../choice/sheet-types.ts";
import { questScaleOf, scaleLabel } from "./quest-scale.ts";
import { readoutFor } from "./readout.ts";

const ID = "passage-through-mirkwood";
const ESCORT = "02055";
const ARAGORN = "01001";
const BANNER = "145013";
const CARADHRAS = "04015";
const FANUIDHOL = "04016";
const SMAUG = "132040";
const TAVERN = "308030";
const SPIDER = "05049";
const names: SheetNames = { card: (id) => id, line: () => null };

// The commit window with the cards named picked: the readout's two numbers and words, the spoken scale, and the same numbers once the commit is sent.
function commit(layout: Layout, picks: readonly string[]) {
  const made = tableFromLayout(ID, { phase: "Quest", ...layout }, { extra: [ESCORT, ARAGORN, BANNER, CARADHRAS, FANUIDHOL, SMAUG, TAVERN, SPIDER] });
  const { state, ctx } = made;
  const ids = picks.map((code) => idOf(state, code));
  const sheet = commitSheet(state, ctx, names);
  const held = { key: sheet.key, ids, shares: [] };
  const before = JSON.stringify(state);
  const readout = readoutFor(state, ctx, sheet, held, (id) => id);
  expect(JSON.stringify(state)).toBe(before);
  const sent = send(start(state), { type: "Commit", cardIds: ids }, ctx).state;
  const [willpower, threat] = (readout?.stats ?? []).map((stat) => stat.value);
  return {
    shown: [willpower, threat],
    engine: [committedWillpower(sent, ctx.cards), stagingThreat(sent, ctx.cards)],
    result: readout?.result ?? "",
    spoken: scaleLabel(questScaleOf(state, ctx, readout)),
  };
}

// The stand-in hero dh1 has this Willpower.
const HERO = commit({}, ["dh1"]).shown[0]!;

describe("the quest numbers while characters are picked", () => {
  it("count Escort from Edoras as committed (02055:A:1)", () => {
    const made = commit({ play: [ESCORT] }, ["dh1", ESCORT]);
    expect(made.shown).toEqual([HERO + 4, 0]);
    expect(made.engine).toEqual(made.shown);
    expect(made.spoken).toContain(`willpower committed ${HERO + 4}`);
  });

  it("count what a committed hero gives the other characters (145013:A:2)", () => {
    const layout: Layout = { heroes: [ARAGORN], attached: [{ code: BANNER, to: ARAGORN }] };
    const alone = commit(layout, ["dh1"]);
    const both = commit(layout, [ARAGORN, "dh1"]);
    // Aragorn's printed 2, and dh1 with 1 more.
    expect(both.shown[0]).toBe(alone.shown[0]! + 2 + 1);
    expect(both.engine).toEqual(both.shown);
  });

  it("lower each questing character under Caradhras (04015:A:1)", () => {
    const made = commit({ active: CARADHRAS }, ["dh1", "dh2"]);
    expect(made.shown[0]).toBe(2 * (HERO - 1));
    expect(made.engine).toEqual(made.shown);
  });

  it("leave out a hero who has not yet paid to count its Willpower (04016:A:1)", () => {
    const made = commit({ active: FANUIDHOL }, ["dh1", "dh2"]);
    expect(made.shown[0]).toBe(0);
    expect(made.engine).toEqual(made.shown);
  });

  it("raise the Threat that counts the committed characters (132040:A:3, 308030:A:1)", () => {
    const smaug = commit({ staging: [SMAUG], play: [ESCORT] }, ["dh1", ESCORT]);
    expect(smaug.shown).toEqual([HERO + 4, 2]);
    expect(smaug.engine).toEqual(smaug.shown);
    // Tavern counts the committed heroes only.
    const tavern = commit({ staging: [TAVERN], play: [ESCORT] }, ["dh1", ESCORT]);
    expect(tavern.shown).toEqual([HERO + 4, 1]);
    expect(tavern.engine).toEqual(tavern.shown);
    expect(tavern.spoken).toContain("threat in staging 1,");
  });

  it("read an enemy that counts the uncommitted characters as it will be (05049:A:1)", () => {
    const layout: Layout = { engaged: [SPIDER], play: [ESCORT], modified: [{ code: SPIDER, from: SPIDER, stats: [["attackForUncommitted", 1]] }] };
    // Printed 4, and dh2 alone stays uncommitted.
    expect(commit(layout, ["dh1", ESCORT]).result).toContain("Enemies to face: 1 (5 attack)");
  });
});
