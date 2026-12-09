// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.forced, rr.first-player, rr.shadow-effects, rr.travel, rr.cost, rr.destroy, rr.response, rr.engaged, rr.surge, rr.attacks-outside-the-combat-phase, rr.effects, faq.progress-without-advancing (data/rules/entries.json); ledger lines of Fire on the Eastemnet (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { answer, endPhase, endRound, resolve, reveal, travel as travelAct, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, fightEnemy, idOf, legalIntents, legalTargets, send, start, tableFromLayout, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { CAPTURED, OBJECTIVES, WILD, held } from "../../../../test/scenarios/fire-on-the-eastemnet/steeds-kit.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { destroyCard } from "../../../rules/core/destroy.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { steedsOn } from "../../../rules/families/eorl/steeds.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";

// What a spec row cannot hold: the false case of a condition, the order of Forced effects, a flow over several windows, an attack that destroys two characters, a verdict. Each test starts its title with the line id it covers (`lineSpec` runs it on
// the records and again without those of the line, and fails a test that holds both ways). The stand-in heroes dh1 and dh2 belong to the first seat, dh3 to the second. The enemy cards are the scenario's own where one matters; `f3` and `f0` are plain enemies of Threat 3 and 0.
const ID = "fire-on-the-eastemnet";
const make = (effects: readonly Effect[]) => (layout: Layout) => tableFromLayout(ID, { stage: "302069", staging: OBJECTIVES, ...layout }, { effects });
const played = (effects: readonly Effect[], layout: Layout, act: Act | readonly Act[]) => playedLayout(ID, { stage: "302069", staging: OBJECTIVES, ...layout }, act, effects, true);
const on = (state: ScenarioState, code: string): number => steedsOn(state, idOf(state, code));
const quiet = (state: ScenarioState): ScenarioState => ({ ...state, window: null, mode: "stopped" });

/** The instructions as one effect frame of the first player (of the card `sourceId` when given), settled: the way a card's own record runs them. */
function inFrame(made: { state: ScenarioState; ctx: ReduceContext }, instructions: readonly Instruction[], sourceId: string | null = null, state: ScenarioState = made.state): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame(quiet(state), { frame: "ResolveEffect", sourceId, actor: 0, peril: false, effectId: "test", instructions: [...instructions], picked: [], cancel: null, blockCancel: null, cause: ruleCause("alep.steeds") }, steps);
  return settle(pushed, made.ctx, steps);
}
const ENEMY = { type: "enemy", control: "any", staging: true } as const;
const KILL: readonly Instruction[] = [{ verb: "Pick", pick: ENEMY }, { verb: "DamageCard", amount: 9, target: "picked" }];
const DISCARD: readonly Instruction[] = [{ verb: "Pick", pick: ENEMY }, { verb: "Discard", target: { kind: "picked" } }];
const offered = (made: { ctx: ReduceContext }, state: ScenarioState, code: string): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger" && intent.cardId === idOf(state, code));

describe("302052:A:1, an enemy takes its steed as it enters play", () => {
  lineSpec("302052:A:1", "an enemy takes one steed as it enters play and none when it engages from the staging area afterwards", (effects) => {
    const done = played(effects, { phase: "Encounter", threat: [50, 28], modified: [held(WILD, 5)] }, [reveal("302057"), endPhase]).run.state;
    expect([zoneOf(done, "302057"), on(done, "302057"), on(done, WILD)]).toEqual(["engaged", 1, 4]);
  });

  lineSpec("302052:A:1", "an enemy with Surge takes its steed before the surge card is revealed: Orcish Wrangler with Panicked Horses holds 2 steeds", (effects) => {
    const state = played(effects, { modified: [held(WILD, 5)], deck: ["302064", "f0"] }, reveal("302058")).run.state;
    expect([on(state, "302058"), on(state, WILD)]).toEqual([2, 3]);
  });

  lineSpec("302052:A:1", "Orcish Wrangler with Exhausted Pursuit captures the steed it took on entering play, so 1 steed goes to Captured Steeds", (effects) => {
    const state = played(effects, { modified: [held(WILD, 5)], deck: ["302066", "f0"] }, reveal("302058")).run.state;
    expect([on(state, "302058"), on(state, CAPTURED), on(state, WILD)]).toEqual([1, 1, 3]);
  });

  // Entwash Crossings puts the Beastmaster into play engaged: Wild Steeds and the Beastmaster both have a Forced effect for the engagement, and the first player orders them.
  const beastmaster = (effects: readonly Effect[], first: string) => played(effects, { phase: "Travel", staging: [...OBJECTIVES, "302060"], discard: ["302056"], modified: [held(WILD, 5)] }, [travelAct("302060"), answer(first), answer("capture")]).run.state;
  lineSpec("302052:A:1", "the first player orders the entering steed before the capture of the Beastmaster: it captures the steed it took, so 1 steed goes to Captured Steeds", (effects) => {
    const state = beastmaster(effects, WILD);
    expect([on(state, "302056"), on(state, CAPTURED), on(state, WILD)]).toEqual([1, 1, 3]);
  });

  lineSpec("302052:A:1", "the first player orders the capture of the Beastmaster before the entering steed: it captures nothing and then takes its steed, so it holds 2", (effects) => {
    const state = beastmaster(effects, "302056");
    expect([on(state, "302056"), on(state, CAPTURED), on(state, WILD)]).toEqual([2, 0, 3]);
  });
});

describe("302052:A:2, the end of the round with no steeds on Wild Steeds", () => {
  lineSpec("302052:A:2", "the check comes before the stage's own Forced effect: To the River! empties Wild Steeds at the end of one round and the players lose at the end of the next", (effects) => {
    // One steed on Wild Steeds, more than on Captured Steeds: at the end of the round the enemy in the staging area captures its steeds and takes the last steed. The check of Wild Steeds (in play since the Setup) comes first.
    const layout = { stage: "302070", staging: [...OBJECTIVES, "f3"], modified: [held(WILD, 1)] };
    const first = played(effects, layout, endRound).run.state;
    expect([first.lost, on(first, WILD), on(first, "f3")]).toEqual([false, 0, 1]);
    expect(played(effects, layout, [endRound, endRound]).run.state.lost).toBe(true);
  });
});

describe("302053:A:1 and 302053:A:2, a card that leaves play other than defeated or explored", () => {
  lineSpec("302053:A:1", "an enemy a card effect discards sends its steeds to Captured Steeds, and one destroyed by damage sends them to Wild Steeds", (effects) => {
    const made = make(effects)({ staging: [...OBJECTIVES, "302057"], modified: [held("302057", 2), held(WILD, 1)] });
    const discarded = inFrame(made, DISCARD);
    expect([on(discarded, CAPTURED), on(discarded, WILD), zoneOf(discarded, "302057")]).toEqual([2, 1, "encounterDiscard"]);
    const defeated = inFrame(made, KILL);
    expect([on(defeated, CAPTURED), on(defeated, WILD)]).toEqual([0, 3]);
  });

  lineSpec("302053:A:2", "a location a card effect discards sends its steeds to Captured Steeds, and one that is explored sends them to Wild Steeds", (effects) => {
    const pick: Instruction = { verb: "Pick", pick: { type: "location", control: "any", names: ["place"] } };
    const made = make(effects)({ active: "place", staging: [...OBJECTIVES], modified: [held("place", 2), held(WILD, 1)] });
    const discarded = inFrame(made, [pick, { verb: "Discard", target: { kind: "picked" } }]);
    expect([on(discarded, CAPTURED), on(discarded, WILD)]).toEqual([2, 1]);
    const explored = inFrame(made, [pick, { verb: "PlaceProgressOn", amount: 2, target: "picked" }]);
    expect([zoneOf(explored, "place"), on(explored, CAPTURED), on(explored, WILD)]).toEqual(["encounterDiscard", 0, 3]);
  });
});

describe("302054:A:3, Morgahk destroys characters", () => {
  // Morgahk (Attack 6) attacks the first player in the combat phase. The attack destroys dh1; dh2 is destroyed by it too (the damage a second defender took) when `both` holds.
  const kill = (effects: readonly Effect[], both: boolean) => {
    const made = make(effects)({ phase: "Combat", heroes: [{ code: "dh2", seat: 0 }], staging: [...OBJECTIVES, "302057"], engaged: ["302054"], modified: [held("302057", 2), held(WILD, 5)] });
    const settled = settle(syncConstants(made.state, made.ctx), made.ctx, []);
    const reached = fight(made, start(settled), (state) => state.window?.kind === "defense");
    const [first, second] = [legalTargets(reached.state, { type: "DeclareDefender" }, made.ctx)[0]!, reached.state.seats[0]!.heroes.find((id) => id !== legalTargets(reached.state, { type: "DeclareDefender" }, made.ctx)[0])!];
    let table = updateCard(reached.state, first, { damage: 40 });
    if (both) {
      const gone = destroyCard(updateCard(table, second, { damage: 40 }), second, made.ctx.cards, [] as EngineStep[]);
      table = { ...gone, pendingAttack: { ...reached.state.pendingAttack!, defense: { hit: [second] } as never } };
    }
    const next = send({ ...reached, state: table }, { type: "DeclareDefender", defenderId: first }, made.ctx);
    return fight(made, next, (state) => state.window?.kind !== "defense" && state.pendingAttack == null && state.stack.length === 0 && (state.pendingEvents?.length ?? 0) === 0).state;
  };
  lineSpec("302054:A:3", "an attack that destroys two characters makes the enemies capture once, not once for each character", (effects) => {
    const done = kill(effects, true);
    expect([on(done, "302057"), on(done, CAPTURED), on(done, WILD)]).toEqual([1, 2, 4]);
  });
  lineSpec("302054:A:3", "an attack that destroys one character makes them capture once", (effects) => {
    const done = kill(effects, false);
    expect([on(done, "302057"), on(done, CAPTURED), on(done, WILD)]).toEqual([1, 2, 4]);
  });
});

describe("302055, Shores of Anduin", () => {
  // Shores of Anduin lies in the victory display; Orc Lookout (Threat 3) or a plain enemy of Threat 0 in the staging area is destroyed by damage.
  const destroyed = (effects: readonly Effect[], enemy: string, captured: number) => {
    const made = make(effects)({ staging: [...OBJECTIVES, enemy], victory: ["302055"], modified: [held(CAPTURED, captured, false), held(WILD, 1)] });
    return { made, state: inFrame(made, KILL) };
  };
  lineSpec("302055:A:2", "the Response is offered when an enemy is destroyed and moves as many steeds from Captured Steeds to Wild Steeds as its printed Threat", (effects) => {
    const { made, state } = destroyed(effects, "302057", 5);
    expect(offered(made, state, "302055")).toBe(true);
    const used = send(start(state), { type: "Trigger", cardId: idOf(state, "302055"), effectId: "302055:response:1" }, made.ctx).state;
    expect([on(used, CAPTURED), on(used, WILD)]).toEqual([2, 4]);
  });
  lineSpec("302055:A:2", "it is not offered when Captured Steeds holds no steed, nor when the destroyed enemy's printed Threat is 0", (effects) => {
    const empty = destroyed(effects, "302057", 0);
    const noThreat = destroyed(effects, "f0", 5);
    const control = destroyed(effects, "302057", 5);
    expect([offered(empty.made, empty.state, "302055"), offered(noThreat.made, noThreat.state, "302055"), offered(control.made, control.state, "302055")]).toEqual([false, false, true]);
  });

  lineSpec("302055:A:3", "Travel: each enemy in the staging area captures its steeds, and with no enemy in the staging area the players cannot travel there", (effects) => {
    const bare = make(effects)({ phase: "Travel", staging: [...OBJECTIVES, "302055"] });
    expect(travelCostUnpayable(bare.state, bare.ctx, idOf(bare.state, "302055"))).toBe(true);
    const done = played(effects, { phase: "Travel", staging: [...OBJECTIVES, "302055", "302057"], modified: [held("302057", 2)] }, travelAct("302055")).run.state;
    expect([on(done, "302057"), on(done, CAPTURED)]).toEqual([0, 2]);
    const ready = make(effects)({ phase: "Travel", staging: [...OBJECTIVES, "302055", "302057"] });
    expect(travelCostUnpayable(ready.state, ready.ctx, idOf(ready.state, "302055"))).toBe(false);
  });
});

describe("the shadow cards of the enemies and the treacheries", () => {
  /** An enemy `enemy` attacks the first hero (undefended) with `shadow` dealt; `tweak` changes the table first. The answers are the options a Choose offers, by id. */
  const struck = (effects: readonly Effect[], shadow: string, layout: Layout, answers: readonly string[] = [], tweak?: (state: ScenarioState, made: ReturnType<ReturnType<typeof make>>) => ScenarioState) => {
    const queue = [...answers];
    return fightEnemy(make(effects), shadow, "f3", layout, { undefended: true, pick: (state) => (queue.length > 0 && state.window?.kind === "choose" && state.window.options.includes(queue[0]!) ? queue.shift()! : (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")), ...(tweak ? { tweak } : {}) });
  };
  const hero = (made: { state: ScenarioState }, code = "dh1") => made.state.cards[idOf(made.state, code)]!;

  lineSpec("302056:A:2", "Shadow: the defending player may choose the additional attack instead of the capture, and the enemy attacks again", (effects) => {
    const done = struck(effects, "302056", { engaged: ["f3"], modified: [held("f3", 2)] }, ["attack"]);
    expect(done.run.state.cards[idOf(done.run.state, "dh1")]?.damage).toBe(2);
    expect([on(done.run.state, "f3"), on(done.run.state, CAPTURED)]).toEqual([2, 0]);
  });
  lineSpec("302057:A:2", "Shadow: the defending player may choose that the enemy cannot take damage this round instead of the capture", (effects) => {
    const done = struck(effects, "302057", { engaged: ["f3"], modified: [held("f3", 2)] }, ["safe"]);
    expect([on(done.run.state, "f3"), on(done.run.state, CAPTURED)]).toEqual([2, 0]);
    expect(done.run.state.modifiers.some((modifier) => modifier.stat === "cannotTakeDamage" && modifier.instanceId === idOf(done.run.state, "f3"))).toBe(true);
  });
  lineSpec("302058:A:3", "Shadow: the attacking enemy captures its steeds only with more steeds on Wild Steeds than on Captured Steeds", (effects) => {
    const tie = struck(effects, "302058", { engaged: ["f3"], modified: [held("f3", 2), held(CAPTURED, 3), held(WILD, 3)] });
    expect([on(tie.run.state, "f3"), on(tie.run.state, CAPTURED)]).toEqual([2, 3]);
    const more = struck(effects, "302058", { engaged: ["f3"], modified: [held("f3", 2), held(CAPTURED, 2), held(WILD, 3)] });
    expect([on(more.run.state, "f3"), on(more.run.state, CAPTURED)]).toEqual([1, 4]);
  });
  lineSpec("302062:A:3", "Shadow: the attacking enemy captures its steeds when the attack destroys a character, and not when it does not", (effects) => {
    const hurt = struck(effects, "302062", { engaged: ["f3"], modified: [held("f3", 2), held(WILD, 3)] }, [], (state, made) => updateCard(state, made.hero, { damage: 5 }));
    expect(hero(hurt.run, "dh1").zone).toBe("discard");
    expect([on(hurt.run.state, "f3"), on(hurt.run.state, CAPTURED)]).toEqual([1, 2]);
    const spared = struck(effects, "302062", { engaged: ["f3"], modified: [held("f3", 2), held(WILD, 3)] });
    expect([on(spared.run.state, "f3"), on(spared.run.state, CAPTURED)]).toEqual([2, 0]);
  });
  lineSpec("302064:A:2", "Shadow: the attacking enemy gets +1 Attack, and +2 instead with more steeds on Wild Steeds than on Captured Steeds", (effects) => {
    const damage = (modified: ReturnType<typeof held>[]) => struck(effects, "302064", { engaged: ["f3"], modified }).run.state.cards[idOf(struck(effects, "302064", { engaged: ["f3"], modified }).run.state, "dh1")]?.damage;
    expect([damage([]), damage([held(WILD, 2)]), damage([held(WILD, 2), held(CAPTURED, 2)])]).toEqual([2, 3, 2]);
  });
  lineSpec("302066:A:2", "Shadow: the defending player exhausts a damaged character they control", (effects) => {
    const done = struck(effects, "302066", { engaged: ["f3"] }, [], (state, made) => updateCard(state, made.hero2, { damage: 2 }));
    expect(done.run.state.cards[idOf(done.run.state, "dh2")]?.exhausted).toBe(true);
  });
});

describe("the locations", () => {
  lineSpec("302060:A:2", "Travel: with no enemy in the encounter discard pile the players cannot travel to Entwash Crossings", (effects) => {
    const empty = make(effects)({ phase: "Travel", staging: [...OBJECTIVES, "302060"] });
    expect(travelCostUnpayable(empty.state, empty.ctx, idOf(empty.state, "302060"))).toBe(true);
    const full = make(effects)({ phase: "Travel", staging: [...OBJECTIVES, "302060"], discard: ["f3"] });
    expect(travelCostUnpayable(full.state, full.ctx, idOf(full.state, "302060"))).toBe(false);
  });

  lineSpec("302061:A:2", "no progress is placed on a location in the staging area, and some is on the active location", (effects) => {
    const place: Instruction[] = [{ verb: "Pick", pick: { type: "location", control: "any", names: ["place"] } }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }];
    const staged = inFrame(make(effects)({ staging: [...OBJECTIVES, "302061", "place"] }), place);
    expect(staged.cards[idOf(staged, "place")]?.progress).toBe(0);
    const active = make(effects)({ staging: [...OBJECTIVES, "302061"], active: "place" });
    expect(inFrame(active, place).cards[idOf(active.state, "place")]?.progress).toBe(1);
  });

  lineSpec("302062:A:2", "Forced: the first player may raise their threat by 2 to cancel the move of a steed", (effects) => {
    const round = (choice: string) => played(effects, { active: "302062", modified: [held(WILD, 3)] }, [endRound, answer(choice)]).run.state;
    const [moved, cancelled] = [round("capture"), round("cancel")];
    expect([on(moved, "302062"), on(moved, CAPTURED)]).toEqual([3, 1]);
    expect([on(cancelled, "302062"), on(cancelled, CAPTURED)]).toEqual([4, 0]);
    expect(cancelled.seats[0]!.threat - moved.seats[0]!.threat).toBe(2);
    // With no steed remaining on Pillaged Stables nothing is asked and nothing moves.
    const bare = played(effects, { active: "302062", modified: [held("302062", 0, true), held(WILD, 3)] }, endRound).run.state;
    expect([on(bare, "302062"), on(bare, CAPTURED)]).toEqual([0, 0]);
    expect(bare.seats[0]!.threat).toBe(moved.seats[0]!.threat);
  });

  lineSpec("302063:A:4", "Travel: each player exhausts a character they control, and a player with no ready character leaves the cost unpayable", (effects) => {
    const made = make(effects)({ seats: 2, phase: "Travel", staging: [...OBJECTIVES, "302063"] });
    expect(travelCostUnpayable(made.state, made.ctx, idOf(made.state, "302063"))).toBe(false);
    const done = played(effects, { seats: 2, phase: "Travel", staging: [...OBJECTIVES, "302063"] }, [resolve("302063", "travel"), answer("dh1")]).run.state;
    const tired = (code: string): boolean => done.cards[idOf(done, code)]?.exhausted === true;
    expect([tired("dh1"), tired("dh2"), tired("dh3")]).toEqual([true, false, true]);
    const spent = make(effects)({ seats: 2, phase: "Travel", staging: [...OBJECTIVES, "302063"], exhaustedCards: ["dh3"] });
    expect(travelCostUnpayable(spent.state, spent.ctx, idOf(spent.state, "302063"))).toBe(true);
  });
});

describe("302064:A:1, Panicked Horses", () => {
  lineSpec("302064:A:1", "with fewer enemies in play than players one enemy is searched from the deck and added to the staging area, where it takes its steed, and the deck is shuffled", (effects) => {
    const done = played(effects, { modified: [held(WILD, 5)], deck: ["f3", "f0"] }, resolve("302064", "whenRevealed")).run.state;
    expect([zoneOf(done, "f3"), on(done, "f3"), on(done, WILD)]).toEqual(["staging", 1, 4]);
  });
  lineSpec("302064:A:1", "with as many enemies as players no enemy is searched", (effects) => {
    const done = played(effects, { staging: [...OBJECTIVES, "302057"], modified: [held(WILD, 5)], deck: ["f3"] }, resolve("302064", "whenRevealed")).run.state;
    expect([zoneOf(done, "f3"), on(done, "302057"), on(done, WILD)]).toEqual(["encounterDeck", 1, 4]);
  });
  lineSpec("302064:A:1", "with fewer steeds on Wild Steeds than enemies in play the first player chooses which enemies take them", (effects) => {
    const done = played(effects, { staging: [...OBJECTIVES, "302057", "f3", "f0"], modified: [held(WILD, 2)] }, [resolve("302064", "whenRevealed"), answer("f0"), answer("f3")]).run.state;
    expect([on(done, "f0"), on(done, "f3"), on(done, "302057"), on(done, WILD)]).toEqual([1, 1, 0, 0]);
  });
});
