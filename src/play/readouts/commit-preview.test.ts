// Rules: rr.step-3-2, rr.constant-ability, rr.modifiers (data/rules/entries.json); ledger lines 02055:A:1, 145013:A:2, 145015:A:3,
// 22110:A:2, 10008:A:1, 02116:A:1, 11009:A:1, 303082:A:2, 04015:A:1, 04016:A:1, 132040:A:3, 308030:A:1, 05049:A:1. The numbers shown
// while characters are picked for the quest are the ones the table holds once they are committed (rules/quest/commit-preview.ts): in the
// readout, the staging threat's list and the picked rows of the commit list, and reading them changes nothing. The threat a failed
// quest would raise is the engine's, less a waiver and Emissary of the East (rr.step-3-4, 308008:A:1).
import { describe, expect, it } from "vitest";

import { idOf, opened, send, start, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../rules/engine/reduce.ts";
import { committedWillpower, stagingThreat } from "../../rules/quest/quest.ts";
import { commitSheet } from "../choice/bar-sheets.ts";
import { commitPicks, committedRows } from "../choice/commit/commit-picks.ts";
import type { SheetNames } from "../choice/sheet-types.ts";
import { questScaleOf, scaleLabel } from "./quest-scale.ts";
import { readoutFor } from "./readout.ts";
import { trayTiles } from "../choice/tray-logic.ts";
import { threatSourcesOf } from "./threat-sources.ts";

const ID = "passage-through-mirkwood";
const ESCORT = "02055";
const ARAGORN = "01001";
const BANNER = "145013";
const CARADHRAS = "04015";
const FANUIDHOL = "04016";
const SMAUG = "132040";
const TAVERN = "308030";
const SPIDER = "05049";
const DAIN = "02116";
const GIMLI = "01004";
const NAVIGATOR = "11009";
const FORESIGHT = "303082";
const ESQUIRE = "145015";
const FARAMIR = "01014";
const RED_BOOK = "22110";
const MERRY = "10001";
const RANGER = "10008";
const SCOUT_AHEAD = "10009";
const EMISSARY = "308008";
const EASTERLING = "308001";
const OLD_FOREST_ROAD = "01099";
const names: SheetNames = { card: (id) => id, line: () => null };

// The side quest chosen as the current quest until the end of the phase (emce.side-quests-in-play).
const asCurrentQuest = (state: ScenarioState, id: string): ScenarioState => ({ ...state, sideQuests: true, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat: "currentQuest", amount: 1, until: "endOfPhase" }] });

// The commit window with the cards named picked: the readout's two numbers and words, the spoken scale, and the same numbers once the commit is sent.
function commit(layout: Layout, picks: readonly string[], scenario = ID, sideQuest?: string) {
  const extra = [ESCORT, ARAGORN, BANNER, CARADHRAS, FANUIDHOL, SMAUG, TAVERN, SPIDER, DAIN, GIMLI, NAVIGATOR, FORESIGHT, ESQUIRE, FARAMIR, RED_BOOK, MERRY, RANGER, SCOUT_AHEAD, EMISSARY, EASTERLING];
  const made = tableFromLayout(scenario, { phase: "Quest", ...layout }, { extra });
  const { ctx } = made;
  const state = sideQuest ? opened(made, asCurrentQuest(made.state, idOf(made.state, sideQuest))).state : made.state;
  const ids = picks.map((code) => idOf(state, code));
  const sheet = commitSheet(state, ctx, names);
  const held = { key: sheet.key, ids, shares: [] };
  const before = JSON.stringify(state);
  const readout = readoutFor(state, ctx, sheet, held, (id) => id);
  expect(JSON.stringify(state)).toBe(before);
  const sent = ids.length > 0 ? send(start(state), { type: "Commit", cardIds: ids }, ctx).state : state;
  const [willpower, threat] = (readout?.stats ?? []).map((stat) => stat.value);
  const table = commitPicks(state, ctx, sheet, held);
  const tiles = trayTiles(committedRows(sheet, table, ctx));
  return {
    // The staging threat's list, and the commit list's rows as their numbers are drawn and spoken (code, then "Willpower 4").
    listed: threatSourcesOf(table.game, ctx).total,
    rows: tiles.map((tile) => `${tile.code} ${tile.stats.map((stat) => `${stat.word} ${stat.value}`).join()}`),
    picked: tiles.filter((tile) => ids.includes(tile.id)).reduce((sum, tile) => sum + (tile.stats[0]?.value ?? 0), 0),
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

  it("count a committed hero with another Gondor character (145015:A:3)", () => {
    const layout: Layout = { play: [FARAMIR], attached: [{ code: ESQUIRE, to: "dh1" }] };
    expect(commit(layout, ["dh1"]).shown[0]).toBe(HERO);
    const both = commit(layout, ["dh1", FARAMIR]);
    expect(both.shown[0]).toBe(HERO + 1 + 2);
    expect(both.engine).toEqual(both.shown);
  });

  it("count what a committed Hobbit hero gives the Hobbits (22110:A:2)", () => {
    const made = commit({ heroes: [MERRY], attached: [{ code: RED_BOOK, to: MERRY }] }, [MERRY]);
    expect(made.shown[0]).toBe(3);
    expect(made.engine).toEqual(made.shown);
  });

  it("count an ally committed to a side quest (10008:A:1)", () => {
    const made = commit({ play: [RANGER], staging: [SCOUT_AHEAD] }, [RANGER], ID, SCOUT_AHEAD);
    expect(made.shown[0]).toBe(3);
    expect(made.engine).toEqual(made.shown);
  });

  it("read what a committing character's exhaustion takes away (02116:A:1)", () => {
    const layout: Layout = { heroes: [DAIN, GIMLI] };
    expect(commit(layout, [GIMLI]).shown[0]).toBe(3);
    const both = commit(layout, [DAIN, GIMLI]);
    expect(both.shown[0]).toBe(1 + 2);
    expect(both.engine).toEqual(both.shown);
    // Gimli's row goes down from 3 once Dáin is picked, and the picked rows add up to the readout.
    expect(commit(layout, []).rows).toContain(`${GIMLI} Willpower 3`);
    expect(both.rows).toContain(`${GIMLI} Willpower 2`);
    expect(both.picked).toBe(both.shown[0]);
  });

  it("count a character that does not exhaust to commit as ready after the commit (11009:A:1)", () => {
    const made = commit({ play: [NAVIGATOR] }, ["dh1", NAVIGATOR]);
    expect(made.shown[0]).toBe(HERO + 2);
    expect(made.engine).toEqual(made.shown);
    // dh2 and the Navigator stay ready.
    expect(made.result).toContain("Ready after this: 2");
  });

  it("drop the Defense of a hero who has now committed this round, under Siege (303082:A:2)", () => {
    const made = commit({ stage: "05069", heroes: [ARAGORN], attached: [{ code: FORESIGHT, to: ARAGORN }] }, [ARAGORN], "into-ithilien");
    expect(made.shown[0]).toBe(2);
    expect(made.engine).toEqual(made.shown);
  });

  it("show the picked rows as they will count, and leave the others (04016:A:1)", () => {
    const made = commit({ play: [ESCORT, ESCORT] }, ["dh1", ESCORT]);
    expect(made.rows.filter((row) => row.startsWith(ESCORT))).toEqual([`${ESCORT} Willpower 4`, `${ESCORT} Willpower 2`]);
    expect(made.picked).toBe(made.shown[0]);
    const taxed = commit({ active: FANUIDHOL, play: [ESCORT] }, ["dh1", ESCORT]);
    expect(taxed.rows).toContain("dh1 Willpower 0");
    expect(taxed.picked).toBe(taxed.shown[0]);
  });

  it("list the staging threat with the total the readout shows (132040:A:3, 308030:A:1)", () => {
    for (const staged of [SMAUG, TAVERN]) {
      const made = commit({ staging: [staged], play: [ESCORT] }, ["dh1", "dh2", ESCORT]);
      expect(made.shown[1]).toBeGreaterThan(0);
      expect(made.listed).toBe(made.shown[1]);
    }
  });

  it("say what a failed quest would raise, with Emissary of the East and a waiver (308008:A:1)", () => {
    // Four Threat in staging against nobody's Willpower, at 46: one uncommitted Easterling takes 1 off, so the player ends at 49.
    const layout: Layout = { threat: [46, 28], staging: ["f3", OLD_FOREST_ROAD], heroes: [EASTERLING], attached: [{ code: EMISSARY, to: "dh1" }] };
    const made = tableFromLayout(ID, { phase: "Quest", ...layout }, { extra: [EMISSARY, EASTERLING, OLD_FOREST_ROAD] });
    // The words a failed quest shows once the cards are staged.
    const staged: ScenarioState = { ...made.state, mode: "resolution" };
    expect(stagingThreat(staged, made.ctx.cards)).toBe(4);
    const read = (state: ScenarioState) => readoutFor(state, made.ctx, null, null, (id) => id)?.result;
    expect(read(staged)).toBe("Threat +3 if nothing changes");
    const waived: ScenarioState = { ...staged, modifiers: [...staged.modifiers, { instanceId: "seat:0", sourceId: "table", stat: "noQuestThreat", amount: 1, until: "endOfRound" }] };
    expect(read(waived)).toBe("No progress and no threat if nothing changes");
  });
});

