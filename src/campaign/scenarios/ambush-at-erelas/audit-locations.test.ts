// Rules: alep.loot-piles, alep.errata.lootpiles, alep.looter-x, rr.forced, rr.travel, rr.cost, rr.step-6-4-2, rr.quest-advancement (data/rules/entries.json); ledger lines 300053:A:1, 300053:A:2, 300054:A:1, 300054:A:2, 300055:A:1, 300055:A:2, 300058:A:2, 300058:A:3.
// An audit of Ambush at Erelas (card-audit), the locations: each test is built from the printed words, the alep.* spans and the scenario's readings (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`). The shared tables and helpers are in audit-kit.ts.
import { describe, expect, it } from "vitest";
import { EFFECTS } from "../../../effects/index.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import { drive, engagedCodes, fightEnemy, idOf, opened, send, statOf, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { SWORDSMAN, ALLY, SCOUT, ARNOR, BLADE, AXE, VIGILANT, CAUSE, TOOK, FAVOR, Made, tableOf, damageOn, RINGLEADER, GATES, CROSSROADS, STABLES, BARRICADE, loot, pileOf, hasIntent, travelTo, activeCode, threatsOf } from "./audit-kit.ts";

describe("300053 Erelas Gates", () => {
  const TRAVEL: Layout = { phase: "Travel", staging: [GATES] };
  lineSpec("300053:A:1", "Travel: the player chooses an enemy in play, engaged or staged, and adds the top card of their deck to its loot pile", (effects) => {
    const made = tableOf(effects)({ ...TRAVEL, seats: 1, staging: [GATES, "f3"], engaged: ["f0"], deckOf: [VIGILANT, SCOUT] });
    const done = travelTo(made, GATES, pick("f3"));
    expect(activeCode(done)).toBe(GATES);
    expect(pileOf(done, "f3")).toEqual([VIGILANT]);
    expect(pileOf(done, "f0")).toEqual([]);
  });
  lineSpec("300053:A:1", "Travel: with two players each adds their own top card; both may choose the same enemy, and the cards stay owned by their seats", (effects) => {
    const made = tableOf(effects)({ ...TRAVEL, seats: 2, staging: [GATES, "f3"], deckOf: [{ code: VIGILANT, seat: 0 }, { code: BLADE, seat: 1 }] });
    const done = travelTo(made, GATES, pick("f3"));
    expect(pileOf(done, "f3")).toEqual([VIGILANT, BLADE].sort());
    expect([...lootPile(done, idOf(done, "f3"))].map((id) => done.cards[id]?.owner).sort()).toEqual([0, 1]);
  });
  lineSpec("300053:A:1", "Travel: the players cannot travel when no enemy is in play, nor when every player's deck is empty; one empty deck among two still allows it", (effects) => {
    expect(hasIntent(tableOf(effects)({ ...TRAVEL, seats: 1, deckOf: [VIGILANT] }), "Travel")).toBe(false);
    expect(hasIntent(tableOf(effects)({ ...TRAVEL, seats: 1, staging: [GATES, "f3"] }), "Travel")).toBe(false);
    const ok = tableOf(effects)({ ...TRAVEL, seats: 2, staging: [GATES, "f3"], deckOf: [{ code: VIGILANT, seat: 1 }] });
    expect(hasIntent(ok, "Travel")).toBe(true);
    const done = travelTo(ok, GATES);
    expect(pileOf(done, "f3")).toEqual([VIGILANT]);
  });
  lineSpec("300053:A:2", "Shadow: the defending player raises their threat by 1 for each card in the attacking enemy's loot pile, and no other player does", (effects) => {
    const pile = [loot(SCOUT, "f3"), loot(ARNOR, "f3"), loot(BLADE, "f3")];
    const fought = fightEnemy(tableOf(effects), GATES, "f3", { seats: 2, under: pile }, { undefended: true });
    expect(threatsOf(fought.run.state)).toEqual([31, 28]);
    const none = fightEnemy(tableOf(effects), GATES, "f3", { seats: 1 }, { undefended: true });
    expect(none.run.state.seats[0]?.threat).toBe(28);
  });
});
describe("300054 Crossroads", () => {
  const TRAVEL: Layout = { phase: "Travel", staging: [CROSSROADS], hand: [SCOUT], deckOf: [VIGILANT, BLADE] };
  lineSpec("300054:A:1", "Travel: the discard pile is shuffled into the deck and cards are discarded until an enemy is discarded, which is put into play engaged with the first player and takes its Looter", (effects) => {
    const made = tableOf(effects)({ ...TRAVEL, seats: 1, deck: [], discard: ["place", SWORDSMAN] });
    const done = travelTo(made, CROSSROADS);
    expect(activeCode(done)).toBe(CROSSROADS);
    expect(engagedCodes(done, 0)).toEqual([SWORDSMAN]);
    expect(pileOf(done, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
  });
  lineSpec("300054:A:1", "Travel: the enemy engages the first player, not the other player, and its Looter takes that player's cards", (effects) => {
    const made = tableOf(effects)({ ...TRAVEL, seats: 2, firstPlayer: 1, deck: [], discard: [SWORDSMAN], hand: [{ code: SCOUT, seat: 1 }, { code: ARNOR, seat: 0 }], deckOf: [{ code: VIGILANT, seat: 1 }, { code: AXE, seat: 0 }] });
    const done = travelTo(made, CROSSROADS);
    expect(engagedCodes(done, 1)).toEqual([SWORDSMAN]);
    expect(engagedCodes(done, 0)).toEqual([]);
    expect(pileOf(done, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
  });
  it("300054:A:1 Travel: with no enemy in the deck or the discard pile the cost cannot be paid and the players cannot travel", () => {
    const made = tableOf(EFFECTS)({ ...TRAVEL, seats: 1, deck: ["treachery"], discard: ["place"] });
    expect(hasIntent(made, "Travel")).toBe(false);
    expect(hasIntent(tableOf(EFFECTS)({ ...TRAVEL, seats: 1, deck: ["treachery"], discard: ["place", SWORDSMAN] }), "Travel")).toBe(true);
  });
  lineSpec("300054:A:2", "Shadow: the attacking enemy gets +X Attack, X the number of different spheres in its loot pile, Neutral counted, a sphere twice counted once", (effects) => {
    const pile = [loot(ALLY, "f3"), loot(SCOUT, "f3"), loot(TOOK, "f3"), loot(CAUSE, "f3")];
    const fought = fightEnemy(tableOf(effects), CROSSROADS, "f3", { seats: 1, under: pile }, { undefended: true });
    expect(damageOn(fought.run.state, "dh1")).toBe(4);
    const none = fightEnemy(tableOf(effects), CROSSROADS, "f3", { seats: 1 }, { undefended: true });
    expect(damageOn(none.run.state, "dh1")).toBe(1);
  });
});
describe("300055 Erelas Stables", () => {
  const TRAVEL: Layout = { phase: "Travel", staging: [STABLES] };
  lineSpec("300055:A:1", "Travel: the first player returns an enemy engaged with any player to the staging area, and the enemy keeps its loot pile", (effects) => {
    const made = tableOf(effects)({ ...TRAVEL, seats: 2, engaged: [{ code: "f3", seat: 1 }], under: [loot(SCOUT, "f3")] });
    const done = travelTo(made, STABLES);
    expect(activeCode(done)).toBe(STABLES);
    expect(zoneOf(done, "f3")).toBe("staging");
    expect(pileOf(done, "f3")).toEqual([SCOUT]);
  });
  lineSpec("300055:A:1", "Travel: an enemy in the staging area is not engaged, so with none engaged the players cannot travel; with two engaged the first player picks one", (effects) => {
    expect(hasIntent(tableOf(effects)({ ...TRAVEL, seats: 1, staging: [STABLES, "f3"] }), "Travel")).toBe(false);
    const made = tableOf(effects)({ ...TRAVEL, seats: 2, engaged: [{ code: "f3", seat: 0 }, { code: "f0", seat: 1 }] });
    const done = travelTo(made, STABLES, pick("f0"));
    expect(zoneOf(done, "f0")).toBe("staging");
    expect(zoneOf(done, "f3")).toBe("engaged");
  });
  lineSpec("300055:A:2", "Shadow: a non-unique attacking enemy returns to the staging area after the attack, even when it destroyed the defender; a unique one stays", (effects) => {
    const normal = fightEnemy(tableOf(effects), STABLES, "f3", { seats: 1 }, { undefended: true });
    expect(zoneOf(normal.run.state, "f3")).toBe("staging");
    const destroyed = fightEnemy(tableOf(effects), STABLES, "f3", { seats: 1 }, { undefended: true, tweak: (state, made) => updateCard(state, made.hero, { damage: 5 }) });
    expect(zoneOf(destroyed.run.state, "dh1")).toBe("discard");
    expect(zoneOf(destroyed.run.state, "f3")).toBe("staging");
    const unique = fightEnemy(tableOf(effects), STABLES, RINGLEADER, { seats: 1 }, { undefended: true });
    expect(zoneOf(unique.run.state, RINGLEADER)).toBe("engaged");
  });
});
describe("300058 Stockpile Barricade", () => {
  lineSpec("300058:A:2", "each enemy gets +1 Defense for each attachment card in its own loot pile, whether it is staged or engaged; the other card types give none", (effects) => {
    const made = tableOf(effects)({ seats: 1, staging: [BARRICADE, "f3"], engaged: ["f0"], under: [loot(BLADE, "f3"), loot(AXE, "f3"), loot(SCOUT, "f3"), loot(FAVOR, "f0")] });
    expect(statOf(made.state, made.cards, "f3", "defense")).toBe(3);
    expect(statOf(made.state, made.cards, "f0", "defense")).toBe(2);
    const without = tableOf(effects)({ seats: 1, staging: ["f3"], under: [loot(BLADE, "f3")] });
    expect(statOf(without.state, without.cards, "f3", "defense")).toBe(1);
  });
  /** The first player declines to engage and the engagement checks run until the first attack: its phase and the card of the attacker. */
  const untilAttack = (made: Made): ScenarioState => {
    const declined = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    return drive(made, declined, (state) => state.window?.kind === "defense" || state.phase === "Combat").state;
  };
  lineSpec("300058:A:3", "Forced: after Looter resolves on an enemy with no attachment in its loot pile, it makes an immediate attack against the player it engaged", (effects) => {
    // The Swordsman (engagement cost 30) is engaged by the player's threat 40, takes the hand card Scout and the top card Vigilant: no attachment, so it attacks at once, in the encounter phase.
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", threat: [40, 28], staging: [BARRICADE, SWORDSMAN], hand: [SCOUT], deckOf: [VIGILANT, ARNOR] });
    const state = untilAttack(made);
    expect(pileOf(state, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
    expect(state.window?.kind).toBe("defense");
    expect(state.phase).toBe("Encounter");
    // With an attachment in the pile (the Blade on top of the deck) it does not attack at once: the first attack is the combat phase's.
    const armed = untilAttack(tableOf(effects)({ seats: 1, phase: "Encounter", threat: [40, 28], staging: [BARRICADE, SWORDSMAN], hand: [SCOUT], deckOf: [BLADE, ARNOR] }));
    expect(pileOf(armed, SWORDSMAN)).toEqual([SCOUT, BLADE].sort());
    expect(armed.phase).toBe("Combat");
  });

});
