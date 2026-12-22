// Rules: rr.step-3-4, rr.step-6-4-3, rr.step-6-8-3, rr.destroy, rr.explored (data/rules/entries.json). The fold of a game's steps into the facts a feat reads
// (play-facts.ts): each fact on a table built from a layout, with the engine's own steps; the two a layout cannot stage by hand (an enemy destroyed outside
// combat, a character defending for another player) on the steps such a card leaves, handed to the fold with the layout's states.
import { describe, expect, it } from "vitest";

import { tableFromLayout, type Layout, type LayoutTable } from "../../../test/harness/layout.ts";
import { idsOf, opened, run } from "../../../test/harness/scene-kit.ts";
import type { Instruction } from "../../catalog/boundary.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { updateCard, type ScenarioState } from "../../rules/core/state.ts";
import { reduce, type PlayerIntent } from "../../rules/engine/reduce.ts";
import { factsFold, PLAY_FACTS_VERSION, type PlayFacts } from "./play-facts.ts";

// East Bight Patrol (Goblin, Orc; attack 3, defense 1, 2 hit points), Forest Spider (Creature, Spider), Cavern Guardian (Undead), Nazgûl of Dol Guldur.
const PATROL = "01097";
const SPIDER = "01096";
const GUARDIAN = "01103";
const NAZGUL = "01102";
const MIRKWOOD = "passage-through-mirkwood";

function table(layout: Layout): LayoutTable {
  return tableFromLayout(MIRKWOOD, layout, { extra: [PATROL, SPIDER, GUARDIAN, NAZGUL] });
}

type Fold = ReturnType<typeof factsFold>;

// Sends each intent to the table and folds what the engine accepted, as a replay's observer does.
function play(fold: Fold, made: LayoutTable, intents: readonly PlayerIntent[]): ScenarioState {
  let state = made.state;
  for (const intent of intents) {
    const result = reduce(state, intent, made.ctx);
    if (!result.ok) throw new Error(`${JSON.stringify(intent)} refused: ${result.reason}`);
    fold.observe(state, result.state, result.steps, intent);
    state = result.state;
  }
  return state;
}

const idOf = (made: LayoutTable, code: string, at = 0): string => idsOf(made.state, code)[at] ?? "";
const fresh = (made: LayoutTable): Fold => factsFold(made.cards);

describe("play facts", () => {
  it("starts with nothing", () => {
    const made = table({});
    expect(fresh(made).facts()).toEqual({
      version: PLAY_FACTS_VERSION,
      bestMargin: 0,
      fewestCommitted: null,
      destroyed: 0,
      byPhase: {},
      byAttack: 0,
      byTrait: {},
      mostInCombat: 0,
      mostAttackers: 0,
      biggestAttack: 0,
      endTraits: [],
      defences: 0,
      cleanMost: 0,
      coveredEveryPlayer: false,
      explored: 0,
      heroesDestroyed: 0,
      alliesDestroyed: 0,
      heroesLeft: [],
      destroyedAt: {},
      destroyedIn: {},
      questSizes: [],
      marks: {},
    });
  });

  it("keeps the largest quest margin and the fewest characters committed to a quest that succeeded", () => {
    const fold = factsFold(table({}).cards);
    // Two characters against 3 threat: 4 willpower, a margin of 1.
    const first = table({ phase: "Quest", staging: ["f3"] });
    play(fold, first, [{ type: "Commit", cardIds: [first.hero, first.hero2] }, { type: "Pass" }]);
    expect(fold.facts()).toMatchObject({ bestMargin: 1, fewestCommitted: 2 });
    // One character against an empty staging area: a margin of 2, and only one committed.
    const second = table({ phase: "Quest" });
    play(fold, second, [{ type: "Commit", cardIds: [second.hero] }, { type: "Pass" }]);
    expect(fold.facts()).toMatchObject({ bestMargin: 2, fewestCommitted: 1 });
    // A quest that fails leaves both as they were.
    const failed = table({ phase: "Quest", staging: ["f3", "f3"] });
    play(fold, failed, [{ type: "Commit", cardIds: [failed.hero] }, { type: "Pass" }]);
    expect(fold.facts()).toMatchObject({ bestMargin: 2, fewestCommitted: 1 });
  });

  it("counts the locations explored", () => {
    const made = table({ phase: "Quest", active: "place" });
    const fold = fresh(made);
    play(fold, made, [{ type: "Commit", cardIds: [made.hero, made.hero2] }, { type: "Pass" }]);
    expect(fold.facts().explored).toBe(1);
    // Progress that leaves the location short of its quest points (4 willpower against 3 threat: 1) explores nothing.
    const short = table({ phase: "Quest", active: "place", staging: ["f3"] });
    const again = fresh(short);
    play(again, short, [{ type: "Commit", cardIds: [short.hero, short.hero2] }, { type: "Pass" }]);
    expect(again.facts().explored).toBe(0);
  });

  it("counts an enemy destroyed by an attack with its attackers, its attack and its traits", () => {
    const made = table({ phase: "PlayerAttacks", engaged: [PATROL] });
    const fold = fresh(made);
    play(fold, made, [{ type: "DeclareAttackers", enemyId: idOf(made, PATROL), attackerIds: [made.hero, made.hero2] }]);
    expect(fold.facts()).toMatchObject({ destroyed: 1, byAttack: 1, byPhase: { Combat: 1 }, byTrait: { Goblin: 1, Orc: 1 }, mostAttackers: 2, biggestAttack: 4, mostInCombat: 1 });
  });

  it("counts nothing for an attack that leaves the enemy alive", () => {
    const made = table({ phase: "PlayerAttacks", engaged: [SPIDER, GUARDIAN] });
    const fold = fresh(made);
    // Four hit points against 4 attack less 1 defense: the Forest Spider survives with 3 damage.
    play(fold, made, [{ type: "DeclareAttackers", enemyId: idOf(made, SPIDER), attackerIds: [made.hero, made.hero2] }]);
    expect(fold.facts()).toMatchObject({ destroyed: 0, byAttack: 0, mostAttackers: 0, biggestAttack: 0, byTrait: {} });
    // A second attack, by one hero on the Cavern Guardian (2 hit points, 1 defense), leaves 1 damage: it holds.
    const state = play(fold, made, [{ type: "DeclareAttackers", enemyId: idOf(made, GUARDIAN), attackerIds: [made.hero] }]);
    expect(state.cards[idOf(made, GUARDIAN)]?.zone).toBe("engaged");
    expect(fold.facts().destroyed).toBe(0);
  });

  it("does not count a kill by another cause, in a later phase, as the earlier attack's", () => {
    const made = table({ phase: "PlayerAttacks", engaged: [SPIDER] });
    const fold = fresh(made);
    const enemy = idOf(made, SPIDER);
    // The attack leaves the Forest Spider alive and is over (nothing left to resolve).
    const survived = play(fold, made, [{ type: "DeclareAttackers", enemyId: enemy, attackerIds: [made.hero, made.hero2] }]);
    expect(survived.cards[enemy]?.zone).toBe("engaged");
    // In the next quest phase, direct damage destroys it.
    const next = { ...survived, phase: "Quest" as const, round: survived.round + 1 };
    const dead = updateCard(next, enemy, { zone: "discard" });
    fold.observe(next, dead, [{ kind: "destroy", targetId: enemy }], { type: "Pass" });
    expect(fold.facts()).toMatchObject({ destroyed: 1, byAttack: 0, mostAttackers: 0, biggestAttack: 0, byPhase: { Quest: 1 }, mostInCombat: 0 });
    expect(fold.facts().destroyedIn).toEqual({ "Forest Spider": [`${next.round}:Quest`] });
  });

  it("keeps every number of characters a successful quest was made with, so a quest of one is not hidden by one of none", () => {
    const fold = factsFold(table({}).cards);
    const solo = table({ phase: "Quest" });
    play(fold, solo, [{ type: "Commit", cardIds: [solo.hero] }, { type: "Pass" }]);
    expect(fold.facts().questSizes).toEqual([1]);
    // A quest that succeeds with nothing committed (willpower from no character) is read at 0; the 1 stays.
    const none = table({ phase: "Quest" });
    fold.observe(none.state, none.state, [{ kind: "quest", willpower: 1, threat: 0, cause: { rule: "rr.step-3-4" } }], { type: "Pass" });
    expect(fold.facts()).toMatchObject({ fewestCommitted: 0, questSizes: [0, 1] });
  });

  it("keeps the round of each time an enemy was destroyed, by its printed name", () => {
    const made = table({ staging: [PATROL] });
    const enemy = idOf(made, PATROL);
    const fold = fresh(made);
    const after = updateCard(made.state, enemy, { zone: "discard" });
    fold.observe(made.state, after, [{ kind: "destroy", targetId: enemy }], { type: "Pass" });
    expect(fold.facts().destroyedAt).toEqual({ "East Bight Patrol": [made.state.round] });
  });

  it("counts the enemies destroyed in one combat phase, by any means", () => {
    const made = table({ phase: "PlayerAttacks", engaged: [{ code: "f3", seat: 0, damage: 2 }, { code: "f3", seat: 0, damage: 2 }] });
    const fold = fresh(made);
    play(fold, made, [
      { type: "DeclareAttackers", enemyId: idOf(made, "f3", 0), attackerIds: [made.hero] },
      { type: "DeclareAttackers", enemyId: idOf(made, "f3", 1), attackerIds: [made.hero2] },
    ]);
    expect(fold.facts()).toMatchObject({ destroyed: 2, byAttack: 2, mostInCombat: 2, mostAttackers: 1, biggestAttack: 2 });
  });

  it("counts an enemy destroyed in no attack by the phase it was destroyed in", () => {
    const made = table({ phase: "Encounter", engaged: [PATROL] });
    const fold = fresh(made);
    const enemy = idOf(made, PATROL);
    const after = { ...made.state, cards: { ...made.state.cards, [enemy]: { ...made.state.cards[enemy]!, zone: "discard" as const } } };
    fold.observe(made.state, after, [{ kind: "destroy", targetId: enemy }], { type: "Pass" });
    expect(fold.facts()).toMatchObject({ destroyed: 1, byAttack: 0, byPhase: { Encounter: 1 }, mostInCombat: 0, byTrait: { Goblin: 1, Orc: 1 } });
  });

  it("reads the printed traits of the enemies in play at the end", () => {
    const made = table({ phase: "Quest", staging: [NAZGUL, "f3"], engaged: [GUARDIAN] });
    const fold = fresh(made);
    fold.observe(made.state, made.state, [], { type: "Pass" });
    expect(fold.facts().endTraits).toEqual(["Nazgûl", "Undead"]);
  });

  it("counts the attacks a character defended and the most in a round with no damage to a defender", () => {
    // 1 attack against 2 defense: no damage. Two heroes and an ally (1 defense) defend three attacks of Attack 1.
    const made = table({ phase: "Combat", engaged: ["f3", "f3", "f3"], play: ["ally"] });
    const fold = fresh(made);
    const ally = idOf(made, "ally");
    play(fold, made, [
      { type: "Pass" },
      { type: "ChooseEnemy", enemyId: idOf(made, "f3", 0) },
      { type: "DeclareDefender", defenderId: made.hero },
      { type: "ChooseEnemy", enemyId: idOf(made, "f3", 1) },
      { type: "DeclareDefender", defenderId: made.hero2 },
      { type: "DeclareDefender", defenderId: ally },
    ]);
    expect(fold.facts()).toMatchObject({ defences: 3, cleanMost: 3 });
  });

  it("does not count a defence that cost the defender damage as clean", () => {
    const made = table({ phase: "Combat", engaged: [PATROL] });
    const fold = fresh(made);
    play(fold, made, [{ type: "Pass" }, { type: "DeclareDefender", defenderId: made.hero }]);
    expect(fold.facts()).toMatchObject({ defences: 1, cleanMost: 0 });
  });

  it("does not count an undefended attack as a defence", () => {
    const made = table({ phase: "Combat", engaged: ["f3"] });
    const fold = fresh(made);
    play(fold, made, [{ type: "Pass" }, { type: "Undefended", heroId: made.hero }]);
    expect(fold.facts()).toMatchObject({ defences: 0, cleanMost: 0 });
  });

  describe("one character defending an attack against each player", () => {
    // The engine lets a card with its own text defend for another player; the steps such a card leaves are handed to the fold as they are.
    const attack = (seat: number, enemyId: string, defender: string): EngineStep[] => [
      { kind: "attack", side: "enemy", seat, enemyId },
      { kind: "strike", side: "enemy", enemyId, targetId: defender, attack: 1, defense: 2, undefended: false, cause: { rule: "rr.step-6-4-3" } },
    ];

    it("is true when one character defends an attack on each of two players in one round", () => {
      const made = table({ seats: 2, phase: "Combat", engaged: ["f3", { code: "f3", seat: 1 }] });
      const fold = fresh(made);
      fold.observe(made.state, made.state, attack(0, idOf(made, "f3", 0), made.hero), { type: "Pass" });
      fold.observe(made.state, made.state, attack(1, idOf(made, "f3", 1), made.hero), { type: "Pass" });
      expect(fold.facts()).toMatchObject({ defences: 2, coveredEveryPlayer: true });
    });

    it("is false when two characters each defend one player, or one character defends in two rounds", () => {
      const made = table({ seats: 2, phase: "Combat", engaged: ["f3", { code: "f3", seat: 1 }] });
      const split = fresh(made);
      split.observe(made.state, made.state, attack(0, idOf(made, "f3", 0), made.hero), { type: "Pass" });
      split.observe(made.state, made.state, attack(1, idOf(made, "f3", 1), made.hero2), { type: "Pass" });
      expect(split.facts().coveredEveryPlayer).toBe(false);
      const later = fresh(made);
      later.observe(made.state, made.state, attack(0, idOf(made, "f3", 0), made.hero), { type: "Pass" });
      const nextRound = { ...made.state, round: made.state.round + 1 };
      later.observe(nextRound, nextRound, attack(1, idOf(made, "f3", 1), made.hero), { type: "Pass" });
      expect(later.facts().coveredEveryPlayer).toBe(false);
    });

    it("is false with one player", () => {
      const made = table({ phase: "Combat", engaged: ["f3"] });
      const fold = fresh(made);
      fold.observe(made.state, made.state, attack(0, idOf(made, "f3"), made.hero), { type: "Pass" });
      expect(fold.facts().coveredEveryPlayer).toBe(false);
    });
  });

  it("counts the heroes and the allies destroyed and the heroes left in play", () => {
    // Attack 3 against 2 defense: 1 damage, which is the last of 6 hit points.
    const hero = table({ phase: "Combat", engaged: [PATROL] });
    const wounded = { ...hero, state: updateCard(hero.state, hero.hero, { damage: 5 }) };
    const heroFold = fresh(wounded);
    play(heroFold, wounded, [{ type: "Pass" }, { type: "DeclareDefender", defenderId: wounded.hero }]);
    expect(heroFold.facts()).toMatchObject({ heroesDestroyed: 1, alliesDestroyed: 0, heroesLeft: [1] });
    // Attack 3 against 1 defense: 2 damage, an ally of 2 hit points.
    const ally = table({ phase: "Combat", engaged: [PATROL], play: ["ally"] });
    const allyFold = fresh(ally);
    play(allyFold, ally, [{ type: "Pass" }, { type: "DeclareDefender", defenderId: idOf(ally, "ally") }]);
    expect(allyFold.facts()).toMatchObject({ heroesDestroyed: 0, alliesDestroyed: 1, heroesLeft: [2] });
  });

  it("counts the heroes left of each seat", () => {
    const made = table({ seats: 2, phase: "Quest" });
    const fold = fresh(made);
    fold.observe(made.state, made.state, [], { type: "Pass" });
    expect(fold.facts().heroesLeft).toEqual([2, 1]);
  });

  it("gives the same facts for the same steps, and does not change the states it reads", () => {
    const run = (): PlayFacts => {
      const made = table({ phase: "PlayerAttacks", engaged: [PATROL] });
      const fold = fresh(made);
      const before = JSON.stringify(made.state);
      play(fold, made, [{ type: "DeclareAttackers", enemyId: idOf(made, PATROL), attackerIds: [made.hero, made.hero2] }]);
      expect(JSON.stringify(made.state)).toBe(before);
      return fold.facts();
    };
    expect(run()).toEqual(run());
    expect(JSON.parse(JSON.stringify(run()))).toEqual(run());
  });
});

describe("a location that is also an enemy (307081:A:1, alep.faq-secrets-of-the-old-forest)", () => {
  const [WOODS, NAMELESS] = ["307081", "307089"];
  // The Nameless Thing is engaged with 6 of its progress: 3 more fills it.
  const factsOf = (instruction: Instruction): PlayFacts => {
    const made = tableFromLayout("secrets-of-the-old-forest", { staging: [WOODS], engaged: [{ code: NAMELESS, progress: 6 }] });
    const before = opened(made).state;
    const steps: EngineStep[] = [];
    const after = run(made, before, instruction, { sourceId: idsOf(before, NAMELESS)[0]!, steps });
    const fold = factsFold(made.cards);
    fold.observe(before, after, steps, { type: "Pass" });
    return fold.facts();
  };

  it("counts as a destroyed enemy and an explored location when damage fills it", () => {
    expect(factsOf({ verb: "DamageCard", amount: 3, target: "self" })).toMatchObject({ explored: 1, destroyed: 1 });
  });

  it("counts as an explored location only when progress fills it", () => {
    expect(factsOf({ verb: "PlaceProgressOn", amount: 3, target: "self" })).toMatchObject({ explored: 1, destroyed: 0 });
  });
});
