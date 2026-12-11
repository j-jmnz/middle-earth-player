// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds, rr.forced, rr.first-player, rr.shadow-effects, rr.travel, rr.cost, rr.destroy, rr.response, rr.engaged, rr.surge, rr.attacks-outside-the-combat-phase, rr.effects, faq.progress-without-advancing (data/rules/entries.json); ledger lines of Fire on the Eastemnet (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { answer, endPhase, endRound, quest, resolve, reveal, travel as travelAct, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, fightEnemy, idOf, idsOf, legalIntents, legalTargets, resolveRecords, send, start, statOf, tableFromLayout, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { CAPTURED, OBJECTIVES, WILD, held } from "../../../../test/scenarios/fire-on-the-eastemnet/steeds-kit.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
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

  lineSpec("302052:A:1", "an enemy that is announced as added to the staging area again takes no second steed", (effects) => {
    const made = make(effects)({ staging: [...OBJECTIVES, "f3"], modified: [held(WILD, 5)] });
    const announce: readonly Instruction[] = [{ verb: "Pick", pick: ENEMY }, { verb: "AnnounceAddedToStaging" }];
    const once = inFrame(made, announce);
    expect([on(once, "f3"), on(once, WILD)]).toEqual([1, 4]);
    const twice = inFrame(made, announce, null, once);
    expect([on(twice, "f3"), on(twice, WILD)]).toEqual([1, 4]);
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
  // Morgahk (Attack 6) attacks the first player in the combat phase. The attack destroys dh1; with `both` the first player may declare any number of defenders (Stand Together), dh2 defends too, and the damage dealt to dh1 sets off a test Forced effect
  // of dh1 that destroys dh2 as well: the attack destroys two characters.
  // The test record takes the id and line of 302066:whenRevealed:1, a record this table does not use: the harness checks that each step's cause names a real record with a ledger line, and a test record has none of its own, so the borrowed id keeps that check true.
  const BORROWED = "302066:whenRevealed:1";
  const ALSO: Effect = { id: BORROWED, cardCode: "dh2", lines: ["302066:A:1"], timing: "forced", trigger: "damagedByAttack", subject: { type: "hero", control: "any" }, instructions: [{ verb: "DamageCard", amount: 40, target: "self" }] };
  const kill = (effects: readonly Effect[], both: boolean) => {
    const made = make(both ? [...effects.filter((effect) => effect.id !== BORROWED), ALSO] : effects)({ phase: "Combat", heroes: [{ code: "dh2", seat: 0 }], staging: [...OBJECTIVES, "302057"], engaged: ["302054"], modified: [held("302057", 2), held(WILD, 5)] });
    const settled = settle(syncConstants(made.state, made.ctx), made.ctx, []);
    const many = both ? { ...settled, modifiers: [...settled.modifiers, { instanceId: "seat:0", sourceId: "seat:0", stat: "declaresManyDefenders" as const, amount: 1, until: "endOfPhase" as const }] } : settled;
    const reached = fight(made, start(many), (state) => state.window?.kind === "defense");
    const first = legalTargets(reached.state, { type: "DeclareDefender" }, made.ctx)[0]!;
    // dh1 holds 5 damage of its 6 hit points, so the 4 damage Morgahk deals past a Defense of 2 destroy it.
    const table = updateCard(reached.state, first, { damage: 5 });
    const next = send({ ...reached, state: table }, { type: "DeclareDefender", defenderId: first }, made.ctx);
    const second = idOf(settled, "dh2");
    // The other defender is declared once, then the damage goes to dh1 (the first of the two options).
    const choose = (state: ScenarioState): string => {
      const options = state.window?.kind === "choose" ? state.window.options : [];
      return options.includes("done") ? (state.pendingAttack?.defense?.extra?.includes(second) ? "done" : second) : (options[0] ?? "");
    };
    const done = fight(made, next, (state) => state.window?.kind !== "defense" && state.pendingAttack == null && state.stack.length === 0 && (state.pendingEvents?.length ?? 0) === 0, { choose }).state;
    if (both) expect([zoneOf(done, "dh1"), zoneOf(done, "dh2")]).toEqual(["discard", "discard"]);
    return done;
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

describe("the enemies and the treacheries that act when they are revealed or engaged", () => {
  lineSpec("302054:A:2", "Forced: at the beginning of the quest phase Morgahk attacks the first player at once, from the staging area or engaged, and is dealt a shadow card that is discarded after", (effects) => {
    for (const where of ["staging", "engaged"] as const) {
      const layout = { phase: "Planning" as const, deck: ["302064", "f0", "f0", "f0"], ...(where === "staging" ? { staging: [...OBJECTIVES, "302054"] } : { engaged: ["302054"] }) };
      const done = played(effects, layout, [endPhase, endPhase]).run.state;
      expect([where, zoneOf(done, "dh1"), zoneOf(done, "302064")]).toEqual([where, "discard", "encounterDiscard"]);
    }
  });

  // Entwash Crossings puts the Beastmaster into play engaged with the first player.
  const engaging = (effects: readonly Effect[], modified: ReturnType<typeof held>[], answers: readonly string[], ...then: Act[]) => played(effects, { phase: "Travel", staging: [...OBJECTIVES, "302060"], discard: ["302056"], deck: [], modified }, [travelAct("302060"), ...answers.map((id) => answer(id)), ...then]);
  lineSpec("302056:A:1", "Forced: the engaged player may choose the immediate attack, which is dealt a shadow card, instead of the capture", (effects) => {
    const done = engaging(effects, [held(WILD, 5)], [WILD, "attack"]).run.state;
    expect([done.phase, done.window?.kind]).toEqual(["Travel", "defense"]);
    expect([on(done, "302056"), on(done, CAPTURED)]).toEqual([1, 0]);
  });
  lineSpec("302056:A:1", "Forced: with no steed to move the capture is not offered and the immediate attack is made without a choice", (effects) => {
    // The attack is made at once, in the travel phase, and waits for the defender: without the record the enemy attacks only in the combat phase.
    const done = engaging(effects, [], []).run.state;
    expect([done.phase, done.window?.kind]).toEqual(["Travel", "defense"]);
  });

  lineSpec("302065:A:1", "When Revealed: each ready character is exhausted or takes 1 damage as its controller chooses, and with more steeds on Wild Steeds than on Captured Steeds the card gains surge", (effects) => {
    const more = played(effects, { modified: [held(WILD, 3)], deck: ["f3", "f0"] }, [reveal("302065"), answer("exhaust"), answer("damage")]).run.state;
    expect([more.cards[idOf(more, "dh1")]?.exhausted, more.cards[idOf(more, "dh2")]?.damage, zoneOf(more, "f3")]).toEqual([true, 1, "staging"]);
    const tie = played(effects, { modified: [held(WILD, 3), held(CAPTURED, 3)], deck: ["f3", "f0"] }, [reveal("302065"), answer("exhaust"), answer("damage")]).run.state;
    expect(zoneOf(tie, "f3")).toBe("encounterDeck");
  });

  lineSpec("302066:A:1", "When Revealed: the first player chooses between each enemy capturing its steeds and exhausting each ready damaged character, and an option that can change nothing is not offered", (effects) => {
    const revealed = (choice: string) => {
      const made = make(effects)({ engaged: ["f3"], modified: [held("f3", 2), held(WILD, 3)] });
      const hurt = updateCard(made.state, idOf(made.state, "dh2"), { damage: 1 });
      return resolveRecords(hurt, made.ctx, "302066", "whenRevealed", undefined, (state) => (state.window?.kind === "choose" && state.window.options.includes(choice) ? choice : state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")).state;
    };
    const both = revealed("capture");
    expect([on(both, "f3"), on(both, CAPTURED), both.cards[idOf(both, "dh2")]?.exhausted]).toEqual([1, 2, false]);
    const exhaust = revealed("exhaust");
    expect([on(exhaust, "f3"), exhaust.cards[idOf(exhaust, "dh2")]?.exhausted]).toEqual([2, true]);
    // No damaged character: the capture is the only option and runs without a question.
    const only = played(effects, { engaged: ["f3"], modified: [held("f3", 2), held(WILD, 3)] }, resolve("302066", "whenRevealed")).run.state;
    expect([on(only, "f3"), on(only, CAPTURED)]).toEqual([1, 2]);
  });

  lineSpec("302067:A:1", "Forced: after an enemy is engaged the first player moves a steed from Wild Steeds to Captured Steeds or the enemy gets +3 Attack, and with no steed on Wild Steeds only the attack is offered", (effects) => {
    const run = (modified: ReturnType<typeof held>[], answers: readonly string[]) => played(effects, { phase: "Travel", staging: [...OBJECTIVES, "302060", "302067"], discard: ["f3"], modified }, [travelAct("302060"), ...answers.map((id) => answer(id))]);
    const moved = run([held(WILD, 5)], [WILD, "move"]);
    expect([on(moved.run.state, CAPTURED), on(moved.run.state, WILD)]).toEqual([1, 3]);
    const boosted = run([held(WILD, 5)], [WILD, "attack"]);
    expect([on(boosted.run.state, CAPTURED), statOf(boosted.run.state, boosted.table.cards, "f3", "attack")]).toEqual([0, 4]);
    const empty = run([], []);
    expect([on(empty.run.state, CAPTURED), statOf(empty.run.state, empty.table.cards, "f3", "attack")]).toEqual([0, 4]);
  });
});

describe("the quest cards", () => {
  lineSpec("302068:A:1", "Setup: with two players 7 steeds are placed on Wild Steeds, each player searches for a different enemy and the enemies take their steeds", (effects) => {
    const done = played(effects, { seats: 2, stage: "302068", side: "A", deck: ["f3", "f0", "f3"] }, resolve("302068", "setup")).run.state;
    expect([zoneOf(done, "f3"), zoneOf(done, "f0"), on(done, "f3"), on(done, "f0"), on(done, WILD)]).toEqual(["staging", "staging", 1, 1, 5]);
  });
  lineSpec("302068:A:1", "the second player's search finds an enemy with another title, though the first found one that is announced as added to the staging area", (effects) => {
    const done = played(effects, { seats: 2, stage: "302068", side: "A", deck: ["302056", "302056", "302057", "f3"] }, resolve("302068", "setup")).run.state;
    const staged = ["302056", "302057", "f3"].map((code) => idsOf(done, code).filter((id) => done.cards[id]?.zone === "staging").length);
    expect(staged.slice(0, 2)).toEqual([1, 1]);
  });
  lineSpec("302068:B:2", "Forced: when the move leaves no steed on this stage the stage advances, and with steeds left it does not", (effects) => {
    const round = (left: number) => played(effects, { stage: "302068", modified: [held("302068", left, true), held(WILD, 3)] }, endRound).run.state;
    const last = round(1);
    expect([zoneOf(last, "302069"), on(last, CAPTURED)]).toEqual(["questStage", 1]);
    const more = round(2);
    expect([zoneOf(more, "302068"), on(more, "302068"), on(more, CAPTURED)]).toEqual(["questStage", 1, 1]);
  });
  lineSpec("302069:B:2", "Forced: with enemies in play 1 Per Player steeds move from this stage to Captured Steeds, and with no enemy in play none does", (effects) => {
    const round = (staging: readonly string[]) => played(effects, { stage: "302069", staging: [...OBJECTIVES, ...staging], modified: [held("302069", 3, true), held(WILD, 3)] }, endRound).run.state;
    const [bare, hunted] = [round([]), round(["f3"])];
    expect([on(bare, "302069"), on(bare, CAPTURED), on(hunted, "302069"), on(hunted, CAPTURED)]).toEqual([3, 0, 2, 1]);
  });
  lineSpec("302069:B:3", "the stage cannot be defeated while Orc Battalion is in play: the progress goes on past the 12 quest points", (effects) => {
    const done = played(effects, { stage: "302069", staging: [...OBJECTIVES, "300041"], progress: 11, modified: [held(WILD, 3)] }, quest("success")).run.state;
    expect([zoneOf(done, "302069"), done.cards[idOf(done, "302069")]?.progress]).toEqual(["questStage", 12]);
  });
  lineSpec("302070:B:1", "Morgahk cannot leave the staging area unless there are at least 15 progress tokens on the stage", (effects) => {
    const engaged = (progress: number) => zoneOf(played(effects, { phase: "Encounter", stage: "302070", threat: [50, 28], progress, staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 3)] }, endPhase).run.state, "302054");
    expect([engaged(14), engaged(15)]).toEqual(["staging", "engaged"]);
    // A lethal wound in the staging area still destroys him (the one exit that stays open), and the verdict follows; a card that could not leave play would be destroyed again at every settle.
    const made = make(effects)({ stage: "302070", staging: [...OBJECTIVES, "302054"], modified: [held(WILD, 4), held(CAPTURED, 1)] });
    const dead = inFrame(made, [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true, names: ["Morgahk"] } }, { verb: "DamageCard", amount: 9, target: "picked" }], idOf(made.state, WILD));
    expect([zoneOf(dead, "302054"), !!dead.stageCleared]).toEqual(["victory", true]);
  });
});

describe("302070:B:3, the end of To the River!", () => {
  // Morgahk is destroyed (the engine's own destruction, as damage past his 8 hit points ends in) with `wild` steeds on Wild Steeds and `captured` on Captured Steeds.
  const fall = (effects: readonly Effect[], wild: number, captured: number, victory: readonly string[] = []) => {
    const made = make(effects)({ stage: "302070", staging: [...OBJECTIVES, "302054"], victory, modified: [held(WILD, wild), held(CAPTURED, captured)] });
    const morgahk = made.state.cards[idOf(made.state, "302054")]!;
    const steps: EngineStep[] = [];
    return { made, state: settle(destroyAndAnnounce(quiet(made.state), morgahk, made.ctx.cards.get("302054")!, made.ctx.cards, steps), made.ctx, steps) };
  };
  lineSpec("302070:B:3", "after Morgahk is destroyed the players win with more steeds on Wild Steeds than on Captured Steeds and lose with as many or fewer", (effects) => {
    const won = fall(effects, 4, 1).state;
    const tied = fall(effects, 2, 2).state;
    expect([!!won.stageCleared, !!won.lost, !!tied.stageCleared, !!tied.lost]).toEqual([true, false, false, true]);
  });
  lineSpec("302070:B:3", "the Response of Shores of Anduin in the victory display is used before the verdict, and its steeds count", (effects) => {
    const { made, state } = fall(effects, 1, 3, ["302055"]);
    expect([!!state.stageCleared, !!state.lost, state.window?.kind]).toEqual([false, false, "response"]);
    const used = send(start(state), { type: "Trigger", cardId: idOf(state, "302055"), effectId: "302055:response:1" }, made.ctx).state;
    expect([on(used, WILD), on(used, CAPTURED), !!used.stageCleared]).toEqual([4, 0, true]);
  });
  lineSpec("302070:B:3", "the verdict is given as Morgahk falls to a player attack, before a ready attacker can destroy the enemy that holds steeds", (effects) => {
    // Morgahk (8 hit points, defense 4) holds 5 damage; the first hero attacks with 7 and destroys him. Wild Steeds and Captured Steeds hold 1 each, so the players lose: the second hero, still ready, could destroy Beastmaster (2 steeds) afterwards.
    const made = make(effects)({ phase: "PlayerAttacks", stage: "302070", staging: OBJECTIVES, engaged: [{ code: "302054", damage: 5 }, "302057"], modified: [held("302057", 2), held(WILD, 1), held(CAPTURED, 1), { code: "dh1", from: WILD, stats: [["attack", 5]] }] });
    const settled = settle(syncConstants(made.state, made.ctx), made.ctx, []);
    const attacked = send(start(settled), { type: "DeclareAttackers", enemyId: idOf(settled, "302054"), attackerIds: [idOf(settled, "dh1")] }, made.ctx).state;
    expect([zoneOf(attacked, "302054"), !!attacked.lost, !!attacked.stageCleared, attacked.cards[idOf(attacked, "dh2")]?.exhausted]).toEqual(["victory", true, false, false]);
  });
  lineSpec("302070:B:3", "the players cannot defeat the stage while Morgahk is in play", (effects) => {
    // 15 progress tokens are on the stage, as many as its quest points. Without the line the stage is defeated as the quest phase begins, so the quest is never compared.
    const done = (() => {
      try {
        return played(effects, { phase: "Quest", stage: "302070", staging: [...OBJECTIVES, "302054"], progress: 15, modified: [held(WILD, 3)] }, quest("success")).run.state;
      } catch (error) {
        return expect.fail(`the stage was defeated before the quest: ${String(error)}`);
      }
    })();
    expect([zoneOf(done, "302070"), !!done.stageCleared]).toEqual(["questStage", false]);
  });
});
