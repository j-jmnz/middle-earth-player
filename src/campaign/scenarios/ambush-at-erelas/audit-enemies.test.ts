// Rules: alep.loot-piles, alep.errata.lootpiles, alep.looter-x, rr.forced, rr.travel, rr.cost, rr.step-6-4-2, rr.quest-advancement (data/rules/entries.json); ledger lines 300047:A:1, 300047:A:2, 300049:A:2, 300049:A:3, 300050:A:2, 300050:A:3, 300051:A:2, 300051:A:3, 300052:A:2, 300052:A:3.
// An audit of Ambush at Erelas (card-audit), the enemies: each test is built from the printed words, the alep.* spans and the scenario's readings (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`). The shared tables and helpers are in audit-kit.ts.
import { describe, expect } from "vitest";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { lootPile } from "../../../rules/families/eorl/looter.ts";
import { fightEnemy, idOf, idsOf, statOf, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { SWORDSMAN, ALLY, SCOUT, ARNOR, BLADE, AXE, VIGILANT, STAND, CAUSE, BEORN, Made, tableOf, damageOn, RINGLEADER, SLAVER, BOWMAN, THIEF, loot, pileCodes, endOfRound, attackWith } from "./audit-kit.ts";

describe("300047 Brigand Ringleader", () => {
  const BOOST: Layout["modified"] = [{ code: "dh1", from: "dh2", stats: [["attack", 4]] }, { code: "dh2", from: "dh1", stats: [["attack", 4]] }];
  lineSpec("300047:A:1", "cannot take more than 5 damage each round: an attack of 9 deals 5, and an attack that deals less than 5 is not changed", (effects) => {
    const one = attackWith(tableOf(effects)({ seats: 1, phase: "PlayerAttacks", engaged: [RINGLEADER], modified: BOOST }), RINGLEADER, ["dh1", "dh2"]);
    expect(damageOn(one, RINGLEADER)).toBe(5);
    const small = attackWith(tableOf(effects)({ seats: 1, phase: "PlayerAttacks", engaged: [RINGLEADER] }), RINGLEADER, ["dh1", "dh2"]);
    expect(damageOn(small, RINGLEADER)).toBe(1);
  });
  const ROUND: Layout = { phase: "Refresh" };
  lineSpec("300047:A:2", "Forced: at the end of the round the engaged player adds their top card to the loot pile and heals 1 damage for each different printed cost in it, an X cost a cost of its own", (effects) => {
    // The pile holds costs 1, 0 and X; the card added costs 1 again: three different costs, four cards.
    const made = tableOf(effects)({ ...ROUND, seats: 1, engaged: [{ code: RINGLEADER, damage: 6 }], under: [loot(BLADE, RINGLEADER), loot(CAUSE, RINGLEADER), loot(STAND, RINGLEADER)], deckOf: [VIGILANT, SCOUT, ARNOR] });
    const done = endOfRound(made);
    expect(pileCodes(done, RINGLEADER)).toEqual([BLADE, VIGILANT, CAUSE, STAND].sort());
    expect(damageOn(done, RINGLEADER)).toBe(3);
  });
  lineSpec("300047:A:2", "Forced: not engaged, the Ringleader adds no card and heals nothing", (effects) => {
    const made = tableOf(effects)({ ...ROUND, seats: 1, staging: [{ code: RINGLEADER, damage: 6 }], under: [loot(BLADE, RINGLEADER)], deckOf: [VIGILANT] });
    const staged = endOfRound(made);
    expect(pileCodes(staged, RINGLEADER)).toEqual([BLADE]);
    expect(damageOn(staged, RINGLEADER)).toBe(6);
    expect(pileCodes(staged, RINGLEADER)).not.toContain(VIGILANT);
    const engaged = endOfRound(tableOf(effects)({ ...ROUND, seats: 1, engaged: [{ code: RINGLEADER, damage: 6 }], under: [loot(BLADE, RINGLEADER)], deckOf: [VIGILANT] }));
    expect(pileCodes(engaged, RINGLEADER)).toEqual([BLADE, VIGILANT].sort());
    expect(damageOn(engaged, RINGLEADER)).toBe(5);
  });
  lineSpec("300047:A:2", "Forced: with two players the player it is engaged with adds their top card, which stays owned by that seat; with an empty deck nothing is added but the heal still counts the pile", (effects) => {
    const made = tableOf(effects)({ ...ROUND, seats: 2, engaged: [{ code: RINGLEADER, seat: 1, damage: 6 }], deckOf: [{ code: SCOUT, seat: 0 }, { code: VIGILANT, seat: 1 }] });
    const done = endOfRound(made);
    expect(pileCodes(done, RINGLEADER)).toEqual([VIGILANT]);
    expect(done.cards[lootPile(done, idOf(done, RINGLEADER))[0] ?? ""]?.owner).toBe(1);
    expect(pileCodes(done, RINGLEADER)).not.toContain(SCOUT);
    expect(damageOn(done, RINGLEADER)).toBe(5);
    const empty = endOfRound(tableOf(effects)({ ...ROUND, seats: 1, engaged: [{ code: RINGLEADER, damage: 6 }], under: [loot(BLADE, RINGLEADER), loot(AXE, RINGLEADER)] }));
    expect(pileCodes(empty, RINGLEADER)).toEqual([BLADE, AXE].sort());
    expect(damageOn(empty, RINGLEADER)).toBe(4);
  });
});
describe("300049 Pillaging Swordsman", () => {
  lineSpec("300049:A:2", "gets +X Attack, X the highest printed cost in its own loot pile: an X cost counts 0, an empty pile gives 0, another enemy's pile does not count", (effects) => {
    const made = tableOf(effects)({ seats: 1, staging: [SWORDSMAN, SWORDSMAN], under: [loot(AXE, SWORDSMAN), loot(ARNOR, SWORDSMAN), loot(STAND, SWORDSMAN)] });
    // The pile goes under the first Swordsman only: it holds costs 2, 3 and X.
    const [loaded, bare] = idsOf(made.state, SWORDSMAN);
    const attackOf = (id: string | undefined): number => {
      const card = made.state.cards[id ?? ""];
      return card ? modifiedStat(made.state, card, "attack", made.cards) : -1;
    };
    expect(attackOf(loaded)).toBe(5);
    expect(attackOf(bare)).toBe(2);
    const onlyX = tableOf(effects)({ seats: 1, staging: [SWORDSMAN], under: [loot(STAND, SWORDSMAN)] });
    expect(statOf(onlyX.state, onlyX.cards, SWORDSMAN, "attack")).toBe(2);
  });
  lineSpec("300049:A:3", "Shadow: the top 2 cards of the defending player's deck go into the attacking enemy's loot pile; a deck of one card gives one", (effects) => {
    const two = fightEnemy(tableOf(effects), SWORDSMAN, "f3", { seats: 2, deckOf: [{ code: SCOUT, seat: 0 }, { code: ARNOR, seat: 0 }, { code: BLADE, seat: 0 }, { code: AXE, seat: 1 }] }, { undefended: true });
    expect(pileCodes(two.run.state, "f3")).toEqual([SCOUT, ARNOR].sort());
    expect(two.run.state.cards[lootPile(two.run.state, idOf(two.run.state, "f3"))[0] ?? ""]?.owner).toBe(0);
    const short = fightEnemy(tableOf(effects), SWORDSMAN, "f3", { seats: 1, deckOf: [SCOUT] }, { undefended: true });
    expect(pileCodes(short.run.state, "f3")).toEqual([SCOUT]);
  });
});
describe("300050 Grasping Slaver", () => {
  const defendedBy = (code: string) => (made: Made): string => idOf(made.state, code);
  lineSpec("300050:A:2", "Forced: an ally destroyed by the Slaver's attack is added to the Slaver's loot pile, taken from its owner's discard pile", (effects) => {
    const fought = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 1, play: [ALLY] }, { defender: defendedBy(ALLY) });
    expect(pileCodes(fought.run.state, SLAVER)).toEqual([ALLY]);
    expect(zoneOf(fought.run.state, ALLY)).toBe("under");
    // The same ally destroyed by another enemy's attack is not added.
    const other = fightEnemy(tableOf(effects), "f3", SWORDSMAN, { seats: 1, play: [{ code: ALLY, damage: 1 }], staging: [SLAVER] }, { defender: defendedBy(ALLY) });
    expect(zoneOf(other.run.state, ALLY)).toBe("discard");
    expect(pileCodes(other.run.state, SLAVER)).toEqual([]);
  });
  lineSpec("300050:A:2", "Forced: an ally damaged but not destroyed by the Slaver's attack leaves play into the pile; a hero is not added", (effects) => {
    // Beorn (6 hit points, defense 3) takes 1 damage from the attack of 4.
    const damaged = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 1, play: [BEORN] }, { defender: defendedBy(BEORN) });
    expect(pileCodes(damaged.run.state, SLAVER)).toEqual([BEORN]);
    const hero = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 1 }, { undefended: true });
    expect(pileCodes(hero.run.state, SLAVER)).toEqual([]);
    expect(damageOn(hero.run.state, "dh1")).toBe(4);
  });
  lineSpec("300050:A:3", "Forced: after its attack the defending player assigns damage among their characters, 1 for each ally card in the pile and none for another card type", (effects) => {
    // The pile holds two allies and an attachment: 2 damage go on dh2, the character the player picks.
    const pile = [loot(SCOUT, SLAVER), loot(ARNOR, SLAVER), loot(BLADE, SLAVER)];
    const fought = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 1, under: pile }, { undefended: true, pick: pick("dh2") });
    expect(damageOn(fought.run.state, "dh2")).toBe(2);
    expect(damageOn(fought.run.state, "dh1")).toBe(4);
    const none = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 1, under: [loot(BLADE, SLAVER)] }, { undefended: true, pick: pick("dh2") });
    expect(damageOn(none.run.state, "dh2")).toBe(0);
  });
  lineSpec("300050:A:3", "Forced: the ally the attack destroyed counts, as it is added to the pile first; the damage is taken by the defending player's characters only", (effects) => {
    const fought = fightEnemy(tableOf(effects), "f3", SLAVER, { seats: 2, play: [ALLY, { code: ALLY, seat: 1 }] }, { defender: defendedBy(ALLY), pick: pick("dh2") });
    expect(pileCodes(fought.run.state, SLAVER)).toEqual([ALLY]);
    expect(damageOn(fought.run.state, "dh2")).toBe(1);
    expect(damageOn(fought.run.state, "dh3")).toBe(0);
  });
});
describe("300051 Vengeful Bowman", () => {
  lineSpec("300051:A:2", "Archery X: X is the number of different player card types in its loot pile; two cards of one type count once, an empty pile gives none", (effects) => {
    const types = (pile: ReturnType<typeof loot>[]) => {
      const fought = fightEnemy(tableOf(effects), "f3", "f0", { seats: 1, threat: [20, 28], staging: [BOWMAN], under: pile }, { undefended: true });
      // The Bowman's engagement cost is above the player's threat, so it stays in the staging area; its archery falls on the second hero (the table's recipient of archery): its damage is the Archery X.
      return damageOn(fought.run.state, "dh2");
    };
    expect(types([loot(SCOUT, BOWMAN), loot(ARNOR, BOWMAN), loot(BLADE, BOWMAN), loot(VIGILANT, BOWMAN)])).toBe(3);
    expect(types([loot(SCOUT, BOWMAN), loot(ARNOR, BOWMAN)])).toBe(1);
    expect(types([])).toBe(0);
  });
  lineSpec("300051:A:3", "Shadow: if the attack deals damage, the top card of the defending player's deck goes into the attacking enemy's loot pile; an attack that deals none adds none", (effects) => {
    const dealt = fightEnemy(tableOf(effects), BOWMAN, "f3", { seats: 1, deckOf: [VIGILANT, SCOUT] }, { undefended: true });
    expect(pileCodes(dealt.run.state, "f3")).toEqual([VIGILANT]);
    const blocked = fightEnemy(tableOf(effects), BOWMAN, "f3", { seats: 1, deckOf: [VIGILANT, SCOUT] });
    expect(damageOn(blocked.run.state, "dh1")).toBe(0);
    expect(pileCodes(blocked.run.state, "f3")).toEqual([]);
  });
});
describe("300052 Sneaky Thief", () => {
  const PLAYER_ATTACK: Layout = { seats: 1, phase: "PlayerAttacks" };
  lineSpec("300052:A:2", "Forced: when it would take damage with cards in its loot pile, each card is discarded to its owner's discard pile instead and no damage is taken", (effects) => {
    const made = tableOf(effects)({ ...PLAYER_ATTACK, seats: 2, engaged: [THIEF], under: [loot(SCOUT, THIEF), loot(BLADE, THIEF, 1)] });
    const done = attackWith(made, THIEF, ["dh1", "dh2"]);
    expect(damageOn(done, THIEF)).toBe(0);
    expect(zoneOf(done, THIEF)).toBe("engaged");
    expect(pileCodes(done, THIEF)).toEqual([]);
    expect(done.cards[idOf(done, BLADE)]?.zone).toBe("discard");
    expect(done.cards[idOf(done, BLADE)]?.owner).toBe(1);
    expect(done.cards[idOf(done, SCOUT)]?.owner).toBe(0);
    // With an empty loot pile it takes the damage.
    const bare = attackWith(tableOf(effects)({ ...PLAYER_ATTACK, engaged: [THIEF] }), THIEF, ["dh1", "dh2"]);
    expect(zoneOf(bare, THIEF)).not.toBe("engaged");
  });
  lineSpec("300052:A:3", "Shadow: if the attack destroys a character, the attacking enemy attacks again; if it destroys none, it does not", (effects) => {
    const destroyed = fightEnemy(tableOf(effects), THIEF, "f0", { seats: 1 }, { undefended: true, tweak: (state, made) => updateCard(state, made.hero, { damage: 5 }) });
    expect(zoneOf(destroyed.run.state, "dh1")).toBe("discard");
    expect(damageOn(destroyed.run.state, "dh2")).toBe(1);
    const survived = fightEnemy(tableOf(effects), THIEF, "f0", { seats: 1 }, { undefended: true });
    expect(damageOn(survived.run.state, "dh1")).toBe(1);
    expect(damageOn(survived.run.state, "dh2")).toBe(0);
  });
});
