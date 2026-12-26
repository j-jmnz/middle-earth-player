// Rules: rr.player-elimination, rr.replacement-effects, rr.effects, rr.engagement-check, rr.travel, rr.printed, rr.step-3-4, mec108.time-x, faq.additional-attacks, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { expect } from "vitest";

import { endPhase, endRound, answer, attack, cardSpecs, count, damageOn, deckCount, exhausted, flag, lost, notLost, quest, resolve, resourcesOn, reveal, stagingThreat, stat, threat, won, zone, attachedTo, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, first, idOf, legalTargets, opened, revealFromTop, run, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { attackStrength } from "../../../rules/combat/combat.ts";
import { addModifier } from "../../../rules/core/modified-stat.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

const ID = "pies-for-the-party";
// Deck stand-ins with no effect: enough for every reveal and shadow card a row makes.
const QUIET = Array<string>(12).fill("treachery");
const food = (code: string, resources = 5, seat = 0) => ({ code, resources, seat });
// A Food token is discarded by East Road Toll: with no resource on a hero, the player's only choice is the Food.
const tollFor = (code: string, resources: number, layout: Layout = {}): Row["layout"] => ({ play: [food(code, resources)], deck: QUIET, ...layout });
const TOLL = reveal("307062");

const ROWS: readonly Row[] = [
  // The Party Tree.
  { line: "307049:A:1", layout: { active: "307049" }, act: endPhase, expect: flag("307049", "cannotLeaveUnlessDestroyed") },
  { line: "307049:A:2", layout: { stage: "307098", active: "307049", staging: ["307058"] }, act: endPhase, expect: stat("307058", "engagementCost", 0) },
  // The East Road: two copies, each 2 printed Threat and +1 for the other.
  { line: "307050:A:1", layout: { phase: "Travel", staging: ["307050", "307050"] }, act: endPhase, expect: stagingThreat(6) },
  // A Hungry attacker: a second attack with a new shadow card (two of the four cards go), the first shadow card discarded.
  { line: "307050:A:3", act: attack("307058", { shadow: "307050" }), expect: [deckCount(2), zone("307050", "encounterDiscard")] },
  // Another attacker: +2 Attack (1 printed, 3 against Defense 2).
  { line: "307050:A:3", name: "other enemy", act: attack("f0", { shadow: "307050" }), expect: damageOn("dh1", 1) },

  // The Food objectives: the Forced effect after a token, and the elimination after the last one (solo: the game is lost).
  { line: "307052:A:1", layout: tollFor("307052", 5, {}), act: TOLL, expect: [resourcesOn("307052", 4), exhausted("dh1")] },
  { line: "307053:A:1", layout: tollFor("307053", 5, { hand: ["event"] }), act: TOLL, expect: count("event", "discard", 1) },
  { line: "307054:A:1", layout: tollFor("307054", 5, {}), act: TOLL, expect: damageOn("dh1", 2) },
  { line: "307055:A:1", layout: tollFor("307055", 5, {}), act: TOLL, expect: threat(31) },
  { line: "307056:A:1", layout: tollFor("307056", 5, { deckOf: Array<string>(10).fill("event") }), act: TOLL, expect: count("event", "removed", 8) },
  { line: "307052:A:2", layout: tollFor("307052", 1), act: TOLL, expect: lost },
  { line: "307053:A:2", layout: tollFor("307053", 1), act: TOLL, expect: lost },
  { line: "307054:A:2", layout: tollFor("307054", 1), act: TOLL, expect: lost },
  { line: "307055:A:2", layout: tollFor("307055", 1), act: TOLL, expect: lost },
  { line: "307056:A:2", layout: tollFor("307056", 1), act: TOLL, expect: lost },
  // Two players: the one with the last token is out, the game goes on.
  { line: "307055:A:2", name: "two players", layout: { seats: 2, play: [food("307055", 1, 0), food("307053", 3, 1)], deck: QUIET }, act: TOLL, expect: [notLost, count("307055", "encounterDiscard", 1), resourcesOn("307053", 2)] },

  // Westfarthing Rascals: its undefended attack takes a token and damages no one.
  { line: "307051:A:2", layout: { play: [food("307052")] }, act: attack("307051", { undefended: true }), expect: [damageOn("dh1", 0), resourcesOn("307052", 4)] },

  // Tattling Took.
  { line: "307057:A:3", name: "threat", layout: { play: [food("307053")] }, act: [attack("f0", { shadow: "307057" }), answer("threat")], expect: [threat(33), resourcesOn("307053", 5)] },
  { line: "307057:A:3", name: "food", layout: { play: [food("307053")] }, act: [attack("f0", { shadow: "307057" }), answer("food")], expect: resourcesOn("307053", 4) },

  // Bywater Burglar.
  { line: "307058:A:2", layout: { phase: "Combat", play: [food("307053")], engaged: ["307058"], deck: QUIET, timeCounters: 5 }, act: endPhase, expect: resourcesOn("307053", 4) },
  { line: "307058:A:3", name: "food", layout: { play: [food("307053")] }, act: [attack("f0", { shadow: "307058" }), answer("food")], expect: resourcesOn("307053", 4) },
  // Protector of the Pies is the scenario's card, not an attachment the player controls (rr.ownership-and-control): there is no choice, and it takes the token on its hero.
  { line: "307058:A:3", name: "Protector of the Pies alone", layout: { play: [food("307053")], attached: [{ code: "307061", to: "dh2" }] }, act: attack("f0", { shadow: "307058" }), expect: [resourcesOn("307053", 5), damageOn("dh2", 1), count("307061", "encounterDiscard", 1)] },
  { line: "307058:A:3", name: "attachment", layout: { play: [food("307053")], attached: [{ code: "attachment", to: "dh2" }] }, act: [attack("f0", { shadow: "307058" }), answer("attachment")], expect: [zone("attachment", "discard"), resourcesOn("307053", 5)] },

  // Hankering Hobbit: 3 Attack against Defense 2 of an undefended hero.
  { line: "307059:A:2", layout: { play: [food("307053")], deck: ["307060", "307060"], phase: "Quest" }, act: [reveal("307059"), endPhase], expect: [damageOn("dh1", 3), resourcesOn("307053", 4), zone("307059", "encounterDiscard")] },

  // Waymeet Market is explored by the quest: a lone player may exchange with a set-aside Food, the tokens moving.
  { line: "307060:A:2", layout: { play: [food("307053", 3)], setAside: ["307055"], active: { code: "307060", progress: 3 }, deck: ["treachery", "treachery", "treachery"] }, act: [quest("success"), answer("swap")], expect: [resourcesOn("307055", 3), zone("307053", "setAside")] },

  // Protector of the Pies.
  { line: "307061:A:1", layout: { play: [food("307052")], attached: [{ code: "307061", to: "dh1", encounter: true }], deck: QUIET }, act: TOLL, expect: [resourcesOn("307052", 5), damageOn("dh1", 1), zone("307061", "encounterDiscard")] },
  { line: "307061:A:2", act: reveal("307061"), expect: attachedTo("307061", "dh1") },

  // East Road Toll: a hero's resource or the Food, and no Road travel this round.
  { line: "307062:A:1", layout: { play: [food("307053")], heroResources: 1, deck: QUIET }, act: [TOLL, answer("food")], expect: [resourcesOn("307053", 4), flag("table", "piesNoRoadTravel", true)] },
  { line: "307062:A:1", name: "or a resource from a hero", layout: { play: [food("307053")], heroResources: 1, deck: QUIET }, act: [TOLL, answer("hero"), answer("dh2")], expect: [resourcesOn("dh2", 0), resourcesOn("dh1", 1), resourcesOn("307053", 5)] },
  { line: "307062:A:1", name: "each player chooses their own", layout: { seats: 2, play: [food("307053", 5, 0), food("307055", 5, 1)], heroResources: 1, deck: QUIET }, act: [TOLL, answer("food"), answer("hero")], expect: [resourcesOn("307053", 4), resourcesOn("dh3", 0), resourcesOn("307055", 5), resourcesOn("dh1", 1)] },
  { line: "307062:A:2", layout: { play: [food("307053")] }, act: [resolve("307062", "shadow"), answer("exhaust")], expect: [exhausted("dh1"), resourcesOn("307053", 5)] },

  // Stage 1B.
  { line: "307097:B:2", layout: { deck: QUIET }, act: quest("success"), expect: deckCount(10) },
  { line: "307097:B:3", layout: { play: [food("307055", 5)], staging: ["307057", "307057"], deck: QUIET, timeCounters: 5 }, act: [quest("fail"), answer("307057")], expect: [resourcesOn("307055", 4), count("307057", "encounterDiscard", 1)] },
  { line: "307097:B:3", name: "a side quest with Victory", layout: { play: [food("307055", 5)], staging: ["307057", "307057", "307048"], deck: QUIET, timeCounters: 5 }, act: [quest("fail"), answer("307048")], expect: count("307048", "encounterDiscard", 1) },
  { line: "307097:B:4", layout: { play: [food("307053")], setAside: ["307049"], timeCounters: 1, phase: "Combat", deck: QUIET }, act: endRound, expect: zone("307049", "activeLocation") },

  // Stage 2.
  { line: "307098:A:1", layout: { stage: "307098", side: "A", play: [food("307053", 3)], setAside: ["307049"], deck: QUIET }, act: resolve("307098", "whenRevealed"), expect: [resourcesOn("307053", 5), deckCount(10)] },
  { line: "307098:B:1", layout: { stage: "307098", side: "A", play: [food("307053")], setAside: ["307049"] }, act: resolve("307098", "whenRevealed"), expect: zone("307049", "activeLocation") },
  { line: "307098:B:2", name: "a discarded token loses", layout: { stage: "307098", side: "A", play: [food("307053")], setAside: ["307049"], deck: QUIET }, act: [resolve("307098", "whenRevealed"), TOLL], expect: lost },
  { line: "307061:A:1", name: "a token Protector takes in stage 2B loses nothing", layout: { stage: "307098", side: "A", play: [food("307053")], attached: [{ code: "307061", to: "dh1", encounter: true }], setAside: ["307049"], deck: QUIET }, act: [resolve("307098", "whenRevealed"), TOLL], expect: [notLost, resourcesOn("307053", 5), damageOn("dh1", 1)] },
  { line: "307098:B:2", name: "the end of the round wins", layout: { stage: "307098", play: [food("307053")], deck: QUIET }, act: endRound, expect: won },
];

cardSpecs(ID, ROWS);

lineSpec("307049:A:1", "no effect moves The Party Tree out of play: a discard leaves it the active location", (effects) => {
  const made = tableFromLayout(ID, { active: "307049" }, { effects });
  const synced = opened(made).state;
  const after = run(made, synced, { verb: "MoveEncounterCard", card: "self", to: "discard" }, { sourceId: idOf(synced, "307049") });
  expect(after.cards[idOf(after, "307049")]?.zone).toBe("activeLocation");
  expect(after.activeLocation).toBe(idOf(after, "307049"));
});

// Traveling to The East Road: the Hungry enemy attacks at once (an immediate attack, open in the Travel phase).
const travelRoad = (effects: Parameters<typeof tableFromLayout>[2], toll: boolean): ScenarioState => {
  const made = tableFromLayout(ID, { phase: "Travel", staging: ["307050"], engaged: ["307058"], play: [food("307053")], deck: ["treachery", "treachery"] }, effects);
  const steps: EngineStep[] = [];
  const revealed = toll ? finish({ state: revealFromTop(made.state, made.ctx, "307062", steps).state, steps }, made.ctx, () => "food").state : made.state;
  const open: ScenarioState = { ...revealed, mode: made.state.mode, window: made.state.window, activeSeat: made.state.activeSeat };
  return send(opened(made, open), { type: "Travel", locationId: idOf(open, "307050") }, made.ctx).state;
};

lineSpec("307050:A:2", "The East Road's Travel makes a Hungry enemy attack at once", (effects) => {
  const traveled = travelRoad({ effects }, false);
  expect(traveled.pendingAttack?.immediate).toBe(true);
  expect(traveled.phase).toBe("Travel");
});

lineSpec("307057:A:2", "optionally engaging Tattling Took raises threat by the tokens on the Food objective", (effects) => {
  const made = tableFromLayout(ID, { phase: "Encounter", staging: ["307057"], play: [food("307053", 4)] }, { effects });
  const engaged = finish(send(opened(made), { type: "Engage", enemyId: idOf(made.state, "307057") }, made.ctx), made.ctx).state;
  expect(engaged.seats[0]?.threat).toBe(32);
});

lineSpec("307062:A:1", "East Road Toll stops The East Road's travel attack this round", (effects) => {
  const traveled = travelRoad({ effects }, true);
  expect(traveled.activeLocation).toBe(idOf(traveled, "307050"));
  expect(traveled.pendingAttack?.immediate ?? false).toBe(false);
});

// What a character attacks with (rr.printed, rr.modifiers): Dwarven Axe (01041) gives +1 Attack, Citadel Plate (01040) +4 hit points; neither is part of the value the enemy asks for.
const strength = (effects: Parameters<typeof tableFromLayout>[2], enemy: string, attachment: string, damage = 0): number => {
  const made = tableFromLayout(ID, { engaged: [enemy], attached: [{ code: attachment, to: "dh1" }] }, { ...effects, extra: [attachment] });
  const synced = opened(made).state;
  const hero = first(synced, "dh1");
  const hurt: ScenarioState = { ...synced, cards: { ...synced.cards, [hero]: { ...synced.cards[hero]!, damage } } };
  return attackStrength(hurt, [hero], idOf(hurt, enemy), made.cards);
};

lineSpec("307057:A:1", "Willpower, not Attack, with no Attack bonus: 2 with a Dwarven Axe", (effects) => {
  expect(strength({ effects }, "307057", "01041")).toBe(2);
  expect(strength({ effects }, "f0", "01041")).toBe(3);
  const made = tableFromLayout(ID, { engaged: ["307057"], attached: [{ code: "01041", to: "dh1" }] }, { effects, extra: ["01041"] });
  const synced = opened(made).state;
  const hero = first(synced, "dh1");
  const willing = addModifier(synced, hero, hero, "willpower", 1, "endOfRound");
  expect(attackStrength(willing, [hero], idOf(willing, "307057"), made.cards)).toBe(3);
});

lineSpec("307058:A:1", "Defense, not Attack: the current Defense, without the Attack bonus", (effects) => {
  const made = tableFromLayout(ID, { engaged: ["307058"], attached: [{ code: "01041", to: "dh1" }] }, { effects, extra: ["01041"] });
  const synced = opened(made).state;
  const hero = first(synced, "dh1");
  const guarded = addModifier(synced, hero, hero, "defense", 2, "endOfRound");
  expect(attackStrength(guarded, [hero], idOf(guarded, "307058"), made.cards)).toBe(4);
});

lineSpec("307059:A:1", "printed hit points, not Attack: damage is not taken off, a hit point bonus is not added", (effects) => {
  expect(strength({ effects }, "307059", "01040", 3)).toBe(6);
  expect(strength({ effects }, "307059", "01041")).toBe(6);
});

// The enemy is engaged with the second seat: "against you" is that player, not the first, for the first attack and the additional one.
lineSpec("307050:A:3", "a Hungry attacker attacks the player it attacked again, not the first player", (effects) => {
  const made = (layout: Layout) => {
    const table = tableFromLayout(ID, layout, { effects });
    return { ...table, hero: idOf(table.state, "dh3"), hero2: idOf(table.state, "dh1") };
  };
  const { run: ended } = fightEnemy(made, "307050", "307058", { seats: 2, engaged: [{ code: "307058", seat: 1 }] });
  expect(ended.steps.flatMap((step) => (step.kind === "attack" && step.side === "enemy" ? [step.seat] : []))).toEqual([1, 1]);
});

// Protector of the Pies on a hero: Citadel Plate (01040, restricted) is offered every hero but that one.
lineSpec("307061:A:1", "a restricted attachment played later cannot go on its hero", (effects) => {
  const made = tableFromLayout(ID, { phase: "Planning", hand: ["01040"], heroResources: 4, attached: [{ code: "307061", to: "dh1", encounter: true }] }, { effects, extra: ["01040"] });
  const state = opened(made).state;
  const offered = legalTargets(state, { type: "PlayCard", cardId: idOf(state, "01040") }, made.ctx);
  expect(offered).toContain(idOf(state, "dh2"));
  expect(offered).not.toContain(idOf(state, "dh1"));
});
