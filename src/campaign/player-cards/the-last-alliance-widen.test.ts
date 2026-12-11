// Rules: rr.traits, rr.printed (data/rules/entries.json), alep.faq-300085; ledger line 300085:B:2.
// The Trait word of each condition kind and each stat record a card of The Last Alliance's mark reads: "A or B" for the card with the mark (families/alliance/widen.ts), the word as printed for a card without it and in a game with no pair.
// Each row puts a stand-in card of one trait where the condition looks, and asks the condition for the other trait of the pair: false for the plain card, true once marked.
import { describe, expect, it } from "vitest";

import type { Condition, Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { G_ALLY, G_ALLY_2, G_FOE, G_HERO, R_ALLY, R_FOE, R_HERO, R_PLACE, base, withAlliance } from "../../../test/player-cards/alliance-kit.ts";
import { idsOf, type Table } from "../../../test/harness/scene.ts";
import { stat } from "../../../test/harness/player-table.ts";
import { modifiedStat } from "../../rules/core/modified-stat.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { pickCandidates } from "../../rules/interpret/pick.ts";
import { holds } from "../../rules/interpret/conditions.ts";
import { markState } from "../../rules/families/alliance/mark.ts";

// A Gondor/Ranger deck's card reads "Gondor" in each of its conditions, with a Ranger card where the condition looks.
const marked = (tab: Table, id: string): ScenarioState => markState(tab.state, id, idsOf(tab, G_ALLY), 0);
const reads = (tab: Table, condition: Condition, id: string, mark: boolean): boolean => holds(mark ? marked(tab, id) : tab.state, condition, { actor: 0, sourceId: id, returned: 0 }, tab.ctx);

describe("The Last Alliance (300085:B:2): the Trait word of a condition", () => {
  const rows: readonly [string, Parameters<typeof withAlliance>[1], Condition][] = [
    ["hasEngaged", { allies: [{ code: G_ALLY, seat: 0 }], engaged: [{ code: R_FOE, seat: 0 }] }, { kind: "hasEngaged", trait: "Gondor" }],
    ["enemyInPlay", { allies: [{ code: G_ALLY, seat: 0 }], staging: [R_FOE] }, { kind: "enemyInPlay", trait: "Gondor", is: true }],
    ["heroesAll", { allies: [{ code: G_ALLY, seat: 0 }], heroes: [{ code: G_HERO, seat: 0 }, { code: R_HERO, seat: 0 }] }, { kind: "heroesAll", trait: "Gondor" }],
    ["locationThreat", { allies: [{ code: G_ALLY, seat: 0 }], staging: [R_PLACE] }, { kind: "locationThreat", trait: "Gondor", min: 3 }],
    ["searchable", { allies: [{ code: G_ALLY, seat: 0 }], deck: [R_FOE] }, { kind: "searchable", trait: "Gondor" }],
  ];
  for (const [name, scene, condition] of rows) {
    it(`300085:B:2 The Last Alliance: ${name} reads "Gondor" as "Gondor or Ranger" on a marked card only`, () => {
      const tab = withAlliance(EFFECTS, scene);
      const source = idsOf(tab, G_ALLY);
      expect(reads(tab, condition, source, false)).toBe(false);
      expect(reads(tab, condition, source, true)).toBe(true);
      // A card of another seat's pair, or the mark of a game without a pair, changes nothing.
      expect(holds({ ...marked(tab, source), traitPairs: undefined }, condition, { actor: 0, sourceId: source, returned: 0 }, tab.ctx)).toBe(false);
    });
  }

  it("300085:B:2 The Last Alliance: the words of an all-condition inside are widened as well", () => {
    const tab = withAlliance(EFFECTS, { allies: [{ code: G_ALLY, seat: 0 }], staging: [R_FOE] });
    const source = idsOf(tab, G_ALLY);
    const nested: Condition = { kind: "all", conditions: [{ kind: "enemyInPlay", trait: "Gondor", is: true }] };
    expect(reads(tab, nested, source, false)).toBe(false);
    expect(reads(tab, nested, source, true)).toBe(true);
  });
});

describe("The Last Alliance (300085:B:2): the Trait word of a stat record", () => {
  const records: readonly Effect[] = [
    ...EFFECTS,
    // "Each Gondor enemy gets +1 Threat" and "+1 Defense while defending against a Gondor enemy", constant abilities of a stand-in ally.
    { id: `${G_ALLY_2}:constant:1`, cardCode: G_ALLY_2, lines: [], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", target: "enemies", trait: "Gondor" }] },
    { id: `${G_ALLY_2}:constant:2`, cardCode: G_ALLY_2, lines: [], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", target: "self", when: { kind: "defendingAgainst", trait: "Gondor" } }] },
  ];
  const scene = { allies: [{ code: G_ALLY_2, seat: 0 }], staging: [R_FOE] };
  const settled = (tab: Table, mark: boolean): ScenarioState => syncConstants(mark ? marked(tab, idsOf(tab, G_ALLY_2)) : tab.state, tab.ctx);

  it("300085:B:2 The Last Alliance: the holders of a stat record named by a Trait are the Gondor or Ranger enemies once marked", () => {
    const tab = withAlliance(records, scene);
    const foe = idsOf(tab, R_FOE);
    expect(modifiedStat(settled(tab, false), tab.state.cards[foe]!, "threat", tab.ctx.cards)).toBe(1);
    expect(modifiedStat(settled(tab, true), tab.state.cards[foe]!, "threat", tab.ctx.cards)).toBe(2);
  });

  it("300085:B:2 The Last Alliance: a stat record that holds while defending against a Gondor enemy holds against a Ranger enemy once marked", () => {
    const tab = withAlliance(records, { ...scene, staging: [], engaged: [{ code: R_FOE, seat: 0 }] });
    const ally = idsOf(tab, G_ALLY_2);
    const attacked = (state: ScenarioState): ScenarioState => ({ ...state, pendingAttack: { enemyId: idsOf(tab, R_FOE), defenderId: ally, undefended: false } as unknown as ScenarioState["pendingAttack"] });
    expect(stat(attacked(settled(tab, false)), tab, ally, "defense")).toBe(stat(tab.state, tab, ally, "defense"));
    expect(stat(attacked(settled(tab, true)), tab, ally, "defense")).toBe(stat(tab.state, tab, ally, "defense") + 1);
  });
});

describe("The Last Alliance (300085:B:2): the printed Trait word of a filter", () => {
  // "a hero with the printed Gondor trait" in a card's text is an instance of A in its ability text: it reads "printed Gondor or Ranger" once marked. The Traits of the cards stay as printed (alep.faq-300085).
  it("300085:B:2 The Last Alliance: a printedTrait filter reads a Ranger hero as a match on a marked card only", () => {
    const tab = withAlliance(EFFECTS, { allies: [{ code: G_ALLY, seat: 0 }], heroes: [{ code: G_HERO, seat: 0 }, { code: R_HERO, seat: 0 }] });
    const source = idsOf(tab, G_ALLY);
    const found = (state: ScenarioState) => pickCandidates(state, { type: "hero", control: "you", printedTrait: "Gondor" }, 0, [], source, tab.ctx).sort();
    expect(found(tab.state)).toEqual([idsOf(tab, G_HERO)]);
    expect(found(marked(tab, source))).toEqual([idsOf(tab, G_HERO), idsOf(tab, R_HERO)].sort());
  });
});

// The kit's base table is the one the other tests of the contract read: the stand-ins exist in it.
it("300085:B:2 The Last Alliance: the stand-in cards are part of the kit", () => {
  expect([G_FOE, R_FOE, R_PLACE, R_ALLY].every((code) => base.cards.has(code))).toBe(true);
});
