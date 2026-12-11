// Rules: rr.attachment-cards, rr.deckbuilding, alep.faq-309037, alep.faq-309046 (data/rules/entries.json).
// Castellan Wilhelm's Setup and the Ring Walls of Fangs in the Dark (309037:A:2, 309046, 309047; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card (data/printed/player-cards.json).
import { describe, expect } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { atDefense, fillers, threatened, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { CARD, FOE, ISENGARD_ALLY, WALL_A, WALL_B, WARRIOR, WILHELM, pickEach, started, table, trigger } from "../../../test/player-cards/fitd-kit.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { deckSaveRefusal } from "../../catalog/deck-save.ts";
import { deckRulesOf } from "../../catalog/deck-rules.ts";
import { flagged } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { enterReason } from "../../rules/families/fellsummer/bars.ts";
import { immuneToSource } from "../../rules/families/misc/guards.ts";

describe("Castellan Wilhelm (309037:A:2)", () => {
  // "Setup: Search your collection for Ring Wall A and Ring Wall B and put them into play under your control (they are considered to be attached to your play area).": both Walls are in play, in the play area, controlled by the player.
  lineSpec("309037:A:2", "Castellan Wilhelm: Setup puts Ring Wall A and B into play in the play area", (effects) => {
    const { state } = started(effects, [{ heroes: [WILHELM, WARRIOR], deck: fillers(CARD, 30).map((entry) => entry.code) }]);
    const walls = Object.values(state.cards).filter((card) => card.code === WALL_A || card.code === WALL_B);
    expect(walls.map((card) => card.code).sort()).toEqual([WALL_A, WALL_B]);
    for (const wall of walls) {
      expect(wall.zone).toBe("play");
      expect(wall.controller).toBe(0);
    }
  });
});

describe("Ring Wall A (309046:A:1)", () => {
  // "Cannot be included in a deck.": a deck that holds it is refused by the deckbuilding rule.
  lineSpec("309046:A:1", "Ring Wall A: cannot be included in a deck", (effects) => {
    expect(refused(effects, WALL_A)).toBe(true);
  });

  // "Wall cards are immune to non-Wall card effects.": the Wall is immune to the effect of a hero, and not to the effect of the other Wall.
  lineSpec("309046:A:1", "Ring Wall A: Wall cards are immune to non-Wall card effects", (effects) => {
    const made = started(effects, [{ heroes: [WILHELM, WARRIOR], deck: fillers(CARD, 30).map((entry) => entry.code) }]);
    const state = syncConstants(made.state, made.ctx);
    const [a, b] = [WALL_A, WALL_B].map((code) => Object.values(state.cards).find((card) => card.code === code)?.id ?? "");
    const hero = Object.values(state.cards).find((card) => card.code === WARRIOR)?.id ?? "";
    expect(a).not.toBe("");
    expect(immuneToSource(state, a!, hero, made.ctx)).toBe(true);
    expect(immuneToSource(state, b!, hero, made.ctx)).toBe(true);
    expect(immuneToSource(state, a!, b!, made.ctx)).toBe(false);
  });

  // "You cannot control more than 2 Wall cards.": a third Wall card does not enter play for the player who controls two.
  lineSpec("309046:A:1", "Ring Wall A: a player cannot control more than 2 Wall cards", (effects) => {
    const { state, ctx } = started(effects, [{ heroes: [WILHELM, WARRIOR], deck: fillers(CARD, 30).map((entry) => entry.code) }]);
    const third = spawn(state, WALL_A, { zone: "hand", seat: 0 });
    expect(enterReason(third.state, third.id, ctx, { seat: 0 })).not.toBeNull();
    const [wall] = Object.values(state.cards).filter((card) => card.code === WALL_A);
    expect(enterReason(state, wall!.id, ctx, { seat: 0 })).toBeNull();
  });
});

describe("Ring Wall A (309046:A:2)", () => {
  // "Planning Action: Arrange up to X allies you control into a row between your Wall attachments. X is the tens digit of your threat.": at threat 25 two of three allies are placed, a new arrangement replaces the first.
  lineSpec("309046:A:2", "Ring Wall A: arranges up to X allies between the Walls, X the tens digit of the threat", (effects) => {
    const tab = threatened(table(effects, { start: "planning", heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: WALL_A, seat: 0 }, { code: WALL_B, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }] }), 25);
    const [one, two, three] = tab.ids[ISENGARD_ALLY]!;
    const wall = idsOf(tab, WALL_A);
    expect(triggers(tab.state, tab)).toContain("309046:action:1");
    let run = pickEach(trigger(begin(tab.state), tab, wall, "309046:action:1"), tab, [one!, two!, three!]);
    expect([one, two, three].map((id) => flagged(run.state, id!, "betweenWalls"))).toEqual([true, true, false]);
    run = pickEach(trigger(run, tab, wall, "309046:action:1"), tab, [three!]);
    expect([one, two, three].map((id) => flagged(run.state, id!, "betweenWalls"))).toEqual([false, false, true]);
  });

  // "Planning Action": the Action is not offered in another phase.
  lineSpec("309046:A:2", "Ring Wall A: the arrangement is a Planning Action only", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: WALL_A, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }] });
    expect(triggers(tab.state, tab)).not.toContain("309046:action:1");
    const planning = table(effects, { start: "planning", heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: WALL_A, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }] });
    expect(triggers(threatened(planning, 25).state, planning)).toContain("309046:action:1");
  });
});

describe("Ring Wall B (309047:A:2)", () => {
  // "Response: After an ally between your Wall attachments exhausts to defend an attack, exhaust a Wall attachment and trigger doomed 1 to exhaust any number of other eligible allies between your Wall attachments and declare them as defenders for that attack.":
  // the first ally defends, Ring Wall B answers: a Wall exhausts, the threat rises by 1, the second ally between the Walls exhausts and defends too, the ally outside the row does not.
  lineSpec("309047:A:2", "Ring Wall B: after a row ally exhausts to defend, a Wall exhausts and doomed 1 declares the other row allies as defenders", (effects) => {
    const tab = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], allies: [{ code: WALL_A, seat: 0 }, { code: WALL_B, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }, { code: ISENGARD_ALLY, seat: 0 }], engaged: [{ code: FOE, seat: 0 }] });
    const [first, second, outside] = tab.ids[ISENGARD_ALLY]!;
    const wallA = idsOf(tab, WALL_A);
    const row = { ...tab.state, modifiers: [...tab.state.modifiers, ...[first!, second!].map((id) => ({ instanceId: id, sourceId: wallA, stat: "betweenWalls" as const, amount: 1, until: "whileSourceInPlay" as const }))] };
    let run = atDefense(tab, row);
    run = send(run, { type: "DeclareDefender", defenderId: first! }, tab.ctx);
    for (let guard = 0; guard < 6 && !triggers(run.state, tab).includes("309047:response:1") && run.state.window?.kind !== "playerAttack"; guard += 1) run = send(run, { type: "Pass" }, tab.ctx);
    const threat = run.state.seats[0]?.threat ?? 0;
    run = pickEach(trigger(run, tab, idsOf(tab, WALL_B), "309047:response:1"), tab, [idsOf(tab, WALL_B), second!, outside!]);
    expect(run.state.seats[0]?.threat).toBe(threat + 1);
    expect(run.state.cards[idsOf(tab, WALL_B)]?.exhausted).toBe(true);
    expect(run.state.cards[second!]?.exhausted).toBe(true);
    expect(run.state.cards[outside!]?.exhausted).toBe(false);
    expect(run.state.pendingAttack?.defense?.extra ?? []).toContain(second);
  });
});

describe("Ring Wall B (309047:A:1)", () => {
  // "Cannot be included in a deck.": a deck holding it is refused.
  lineSpec("309047:A:1", "Ring Wall B: cannot be included in a deck", (effects) => {
    expect(refused(effects, WALL_B)).toBe(true);
  });
});

// Whether the deckbuilding check refuses a deck that holds one copy of the Wall (its data is deck-legal here, so the record's own rule is what refuses it).
function refused(effects: readonly Effect[], code: string): boolean {
  const facts = new Map([["h", { name: "H", typeCode: "hero", sphereCode: "tactics", deckLimit: null, deckLegal: true, traits: null }], [code, { name: "Ring Wall", typeCode: "attachment", sphereCode: null, deckLimit: null, deckLegal: true, traits: "Wall." }]]);
  return deckSaveRefusal(["h"], [{ code, count: 1 }], facts, [], deckRulesOf(effects, [code]), 1) != null;
}
