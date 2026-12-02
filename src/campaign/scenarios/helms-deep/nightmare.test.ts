// Rules: mec112.defense, mec112.toughness, rr.active-location, rr.travel, rr.explored, rr.lasting-effects, rr.when, rr.cannot, rr.step-7-2, faq.additional-attacks (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { archeryTotal } from "../../../rules/combat/archery.ts";
import { flagged } from "../../../rules/core/state.ts";
import { attachBlocked } from "../../../rules/interpret/restrictions.ts";
import { announce, answer, attack, attackersOf, cardSpecs, classFlag, count, damageOn, defend, endPhase, endRound, exhausted, flag, progressOn, resourcesOn, reveal, rowProblems, stat, threat, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { play } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, legalTargets, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

// Card specs for the Helm's Deep Nightmare deck (9068): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records of its
// line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the bar on attachments of 906802:A:2, the Berserker's count of blank shadow cards (906803:A:1), the Travel bar and the
// skipped combat phase of the Glittering Caves (906806:A:2, A:3) and the Archery that reaches a location arriving later (906807:A:1).
const SCENARIO = "helms-deep";
const END_OF_ROUND = announce("endOfRound", undefined, { seat: null, phase: "End of round" });
const EXPLORED = { explored: true } as const;
const STAGE_2 = { stage: "143073" } as const;
const STAGE_4 = "143075";
const DEFENSE = "143033";

const ROWS: readonly Row[] = [
  { line: "906802:A:3", name: "Forced: in the staging area, at the end of the round, 1 progress goes on the current quest (2 in all: the stage places 1 itself)", layout: { ...STAGE_2, staging: ["906802"] }, act: END_OF_ROUND, expect: progressOn("143073", 2) },
  { line: "906803:A:1", name: "Forced: dealt a shadow card with no effect, the first option places 2 progress on the active location", layout: { ...STAGE_2, active: "place", deck: ["treachery", "f0"] }, act: [attack("906803", { shadow: "treachery", undefended: true }), answer("progress")], expect: progressOn("place", 2) },
  { line: "906803:A:1", name: "Forced: the second option has it make an additional attack against the defending player", layout: { ...STAGE_2, active: "place", deck: ["906803", "f0"] }, act: [attack("906803", { shadow: "treachery", undefended: true }), answer("attack")], expect: [attackersOf("dh1", ["906803", "906803"]), progressOn("place", 0)] },
  { line: "906803:A:1", name: "Forced: with no active location only the additional attack is offered", layout: { ...STAGE_2, deck: ["906803", "f0"] }, act: attack("906803", { shadow: "treachery", undefended: true }), expect: attackersOf("dh1", ["906803", "906803"]) },
  { line: "906803:A:2", name: "Shadow: the attacking enemy gets +1 Attack", layout: STAGE_2, act: attack("f3", { shadow: "906803", undefended: true }), expect: damageOn("dh1", 2) },
  { line: "906804:A:1", name: "while it is the active location each enemy gets -10 engagement cost", layout: { ...STAGE_2, active: "906804", staging: ["f3"], engaged: ["f0"] }, act: [], expect: [stat("f3", "engagementCost", 40), stat("f0", "engagementCost", 40)] },
  { line: "906804:A:1", name: "the cost of an enemy stops at 0", layout: { ...STAGE_2, active: "906804", staging: ["143034"] }, act: [], expect: stat("143034", "engagementCost", 14) },
  { line: "906804:A:2", name: "Forced: when it is explored the encounter discard pile is shuffled in without it and the first enemy discarded joins the staging area", layout: { ...STAGE_2, staging: ["906804"], deck: ["f3"], discard: ["f3"] }, act: announce("leftPlay", "906804", EXPLORED), expect: [count("906804", "encounterDeck", 0), zone("f3", "staging"), count("f3", "encounterDeck", 1)] },
  { line: "906805:A:1", name: "each enemy in play, staged or engaged, gains Toughness 1", layout: { ...STAGE_2, staging: ["906805", "f3"], engaged: ["f0"] }, act: [], expect: [stat("f3", "toughness", 1), stat("f0", "toughness", 1)] },
  { line: "906805:A:2", name: "Forced: when it is explored each ally in play exhausts", layout: { ...STAGE_2, staging: ["906805"], play: ["ally"] }, act: announce("leftPlay", "906805", EXPLORED), expect: exhausted("ally") },
  { line: "906805:A:3", name: "Shadow: a non-objective attachment the defending player controls is discarded", layout: { ...STAGE_2, attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: "906805", undefended: true }), expect: zone("attachment", "discard") },
  { line: "906806:A:3", name: "Forced: at the end of the round the active Glittering Caves goes to the victory display with its progress and each player raises threat by 2", layout: { stage: STAGE_4, active: { code: "906806", progress: 2 }, seats: 2 }, act: END_OF_ROUND, expect: [zone("906806", "victory"), threat(30, 0), threat(30, 1)] },
  { line: "906807:A:1", name: "When Revealed: the first option removes 1 resource token from The Defense of Helm's Deep", layout: { ...STAGE_2, staging: [{ code: DEFENSE, resources: 2 }], deck: ["f0"] }, act: [reveal("906807"), answer("remove")], expect: resourcesOn(DEFENSE, 1) },
  { line: "906807:A:2", name: "Shadow: the attacking enemy makes an additional attack against the defending player", layout: { ...STAGE_2, deck: ["f0", "f0"] }, act: attack("f3", { shadow: "906807", undefended: true }), expect: attackersOf("dh1", ["f3", "f3"]) },
  { line: "906808:A:2", name: "When Revealed: each player exhausts a character they control", layout: { ...STAGE_2, seats: 2, deck: ["f0"] }, act: [reveal("906808"), answer("dh1")], expect: [exhausted("dh1"), exhausted("dh3")] },
  { line: "906808:A:2", name: "When Revealed: until the end of the round no player card effect readies a character", layout: { ...STAGE_2, deck: ["f0"] }, act: [reveal("906808"), answer("dh1")], expect: classFlag("dh2", "cannotReadyByPlayerCard") },
  { line: "906808:A:3", name: "Shadow: the defending character cannot ready until the end of the round", layout: STAGE_2, act: [attack("f3", { shadow: "906808" }), defend("dh1")], expect: flag("dh1", "cannotReady") },
];

cardSpecs(SCENARIO, ROWS);

describe("906802:A:2 Host of Isengard cannot have attachments", () => {
  lineSpec("906802:A:2", "no card can be attached to it, in the staging area or engaged", (effects) => {
    for (const where of ["staging", "engaged"] as const) {
      const made = tableFromLayout(SCENARIO, { ...STAGE_2, [where]: ["906802"] }, { effects });
      const host = idOf(made.state, "906802");
      expect(attachBlocked(made.state, made.ctx, host, "attachment"), where).toBe(true);
    }
  });
});

// A test-only Shadow effect on a stand-in card deals the Berserker 2 more shadow cards, so it holds 2 with no effect besides the one with an effect: the Forced effect resolves once for each blank one (the ruling of the scenario's file, 906803:A:1).
const MORE_SHADOWS: Effect = { id: "f0:shadow:test", cardCode: "f0", lines: ["f0:A:1"], timing: "shadow", instructions: [{ verb: "Repeat", times: 2, instructions: [{ verb: "DealShadowTo", target: "attacker" as never }] }] };
describe("906803:A:1 once for each shadow card with no effect", () => {
  it("906803:A:1 two blank shadow cards place 2 progress twice (4 explore Deeping Wall), one blank shadow card once", () => {
    const layout = { ...STAGE_2, active: "143038", deck: ["treachery", "treachery", "906803", "f0"] } as const;
    const twice = play(SCENARIO, { line: "906803:A:1", layout, act: [attack("906803", { shadow: "f0", undefended: true }), answer("progress"), answer("progress")], expect: [] }, [...EFFECTS, MORE_SHADOWS], false);
    expect(twice.run.state.cards[idOf(twice.run.state, "143038")]?.zone).not.toBe("activeLocation");
    const once = play(SCENARIO, { line: "906803:A:1", layout: { ...layout, deck: ["906803", "f0"] }, act: [attack("906803", { shadow: "treachery", undefended: true }), answer("progress")], expect: [] }, EFFECTS, false);
    expect(once.run.state.cards[idOf(once.run.state, "143038")]).toMatchObject({ zone: "activeLocation", progress: 2 });
  });
});

describe("906806 Glittering Caves", () => {
  lineSpec("906806:A:2", "the players cannot travel here before stage 4B, and can at 4B", (effects) => {
    const targets = (stage: string): readonly string[] => {
      const made = tableFromLayout(SCENARIO, { stage, phase: "Travel", staging: ["906806"] }, { effects });
      return legalTargets(made.state, { type: "Travel" }, made.ctx).map((id) => made.state.cards[id]?.code ?? "");
    };
    expect(targets("143073")).toEqual([]);
    expect(targets(STAGE_4)).toEqual(["906806"]);
  });

  lineSpec("906806:A:3", "while it is the active location the combat phase is skipped, and not while it is in the staging area", (effects) => {
    expect(flagged(tableFromLayout(SCENARIO, { stage: STAGE_4, active: "906806" }, { effects }).state, "table", "skipCombat")).toBe(true);
    expect(flagged(tableFromLayout(SCENARIO, { stage: STAGE_4, staging: ["906806"] }, { effects }).state, "table", "skipCombat")).toBe(false);
  });
});

describe("906807:A:1 Rain of Arrows reaches a location that enters the staging area later", () => {
  lineSpec("906807:A:1", "each location in the staging area, now and arriving later this round, gains Archery 1", (effects) => {
    const done = play(SCENARIO, { line: "906807:A:1", layout: { ...STAGE_2, staging: ["place"], deck: ["f0"] }, act: [reveal("906807"), reveal("place")], expect: [] }, effects, false);
    expect(archeryTotal(done.run.state, done.table.cards)).toBe(2);
  });
});

describe("906808 lasts to the end of the round", () => {
  it("906808:A:2 no player card effect bars a ready after the round ends: the bar lasts until the end of the round", () => {
    const row: Row = { line: "906808:A:2", layout: { ...STAGE_2, deck: ["f0", "f0"] }, act: [reveal("906808"), answer("dh1"), endPhase, endRound], expect: classFlag("dh2", "cannotReadyByPlayerCard", false) };
    expect(rowProblems(SCENARIO, row, EFFECTS)).toEqual([]);
  });

  it("906808:A:3 the defending character can ready again once the round ends: the bar lasts until the end of the round", () => {
    const row: Row = { line: "906808:A:3", layout: STAGE_2, act: [attack("f3", { shadow: "906808" }), defend("dh1"), endRound], expect: flag("dh1", "cannotReady", false) };
    expect(rowProblems(SCENARIO, row, EFFECTS)).toEqual([]);
  });
});
