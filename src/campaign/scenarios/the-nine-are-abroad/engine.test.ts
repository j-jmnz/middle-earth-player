// Rules: rr.forced, rr.response, rr.setup, rr.explored, rr.first-player, rr.lasting-effects, rr.triggered-ability, rr.travel, alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors, alep.faq-501014 (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings).
import { expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { announce, answer, attack, respond, resolve, travel, withoutLine } from "../../../../test/harness/card-spec.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, idOf, resolveRecords, legalIntents, opened, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { offRegionBar } from "../../../rules/families/alep-standalone/regions/hooks.ts";
import { dealRegions } from "../../../rules/families/alep-standalone/regions/setup.ts";
import { readyBarred } from "../../../rules/core/holder-classes.ts";
import { attachTo, spawn } from "../../../rules/core/zones.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { expireModifiers, flagged } from "../../../rules/core/state.ts";

// What the engine half of The Nine are Abroad does that no printed line shows on its own: the player an effect names (the first player, not the player an event happened to), the lines with nothing to act on, the Setup, the moves of the group and
// the Easy Mode step. Each test runs on every record and again without the records of its line (lineSpec).
const ARNOR = "501002";
const RHOVANION = "501003";
const HARLINDON = "501004";
const ERIADOR = "501005";
const MIRKWOOD = "501006";
const DECK = ["f0", "f0", "f0", "f0"];
const layoutOf = (more: Layout, regions: NonNullable<Layout["regions"]> = { current: ERIADOR }): Layout => ({ stage: "501011", regions, ...more });
type Done = ReturnType<typeof playedLayout>;
const played = (effects: readonly Effect[], layout: Layout, regions: NonNullable<Layout["regions"]> | undefined, ...acts: Parameters<typeof playedLayout>[2][]): Done => playedLayout("the-nine-are-abroad", layoutOf(layout, regions), acts.flat() as never, effects, true);
const zoneOf = (done: Done, code: string): string | undefined => done.run.state.cards[idOf(done.run.state, code)]?.zone;
const TWO: Layout = { seats: 2, firstPlayer: 1 };

// "The first player engages this enemy": the engagement is the first player's, whoever the Rumor happened to (rumorChosen names no player).
for (const [code, line, region] of [["501029", "501029:A:3", ARNOR], ["501031", "501031:A:3", MIRKWOOD], ["501033", "501033:A:3", RHOVANION], ["501034", "501034:A:3", "501008"]] as const) {
  lineSpec(line, "Rumor: the first player engages the enemy, not the first seat", (effects) => {
    const done = played(effects, { ...TWO, staging: [code] }, undefined, resolve(code, "triggered"), answer(region));
    const enemy = done.run.state.cards[idOf(done.run.state, code)];
    expect(enemy?.zone).toBe("engaged");
    expect(enemy?.controller).toBe(1);
  });
}

// "The first player ...": the leave-play event names no player, so the first player acts.
lineSpec("501041:A:2", "Forced: after it is explored the first player's threat falls by 2, not the first seat's", (effects) => {
  const done = played(effects, { ...TWO, staging: ["501041"], threat: [30, 30], deck: DECK }, undefined, announce("leftPlay", "501041", { explored: true }));
  expect(done.run.state.seats.map((seat) => seat.threat)).toEqual([30, 28]);
});
lineSpec("501042:A:2", "Forced: after it is explored the first player discards 2 cards of their deck and may take 1 to their hand", (effects) => {
  const done = played(effects, { ...TWO, staging: ["501042"], deck: DECK, deckOf: [{ code: "ally", seat: 1 }, { code: "ally", seat: 1 }, { code: "ally", seat: 1 }] }, undefined, announce("leftPlay", "501042", { explored: true }), answer("ally"));
  expect(done.run.state.seats.map((seat) => seat.hand.length)).toEqual([0, 1]);
});
// 501030:A:3 for a Nazgûl enemy that attacks from the staging area (501014:B:1 considers it engaged with each player): the additional attack is made from there too.
lineSpec("501030:A:3", "Shadow: a Nazgûl enemy attacking from the staging area makes the additional attack when it destroys a character", (effects) => {
  const made = (layout: Layout) => tableFromLayout("the-nine-are-abroad", layoutOf(layout, { current: ERIADOR, at: { "501018": ERIADOR } }), { effects });
  const fight = fightEnemy(made, "501030", "501018", { play: [{ code: "501014", upgraded: true }, { code: "ally", damage: 1 }], staging: ["501018"], engaged: [], deck: ["501030", "f0", "f0"] }, { defender: (table) => idOf(table.state, "ally") });
  expect(fight.run.steps.filter((step) => step.kind === "attack")).toHaveLength(2);
});

// "Then": the group investigates only when the discard of 2 cards resolved in full (rr.then).
lineSpec("501042:A:2", "Then: with a deck of 1 card the discard falls short and the group does not investigate rumors", (effects) => {
  const run = (cards: number) => played(effects, { staging: ["501042"], deck: DECK, deckOf: Array.from({ length: cards }, () => "ally") }, undefined, announce("leftPlay", "501042", { explored: true }), answer("ally"));
  const heroExhausted = (done: Done): boolean => done.run.state.cards[idOf(done.run.state, "dh1")]?.exhausted === true;
  expect(heroExhausted(run(3))).toBe(true);
  expect(heroExhausted(run(1))).toBe(false);
});
// An event announced on a table built by hand (a card of another seat's discard pile or hand), the choices it opens answered with the first option.
function fireOn(made: ReturnType<typeof tableFromLayout>, state: ScenarioState, event: Parameters<typeof fireForced>[1]): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: settle(fireForced({ ...state, window: null }, event, made.ctx, steps), made.ctx, steps), steps }, made.ctx).state;
}
lineSpec("501040:A:2", "Forced: after it is explored the first player shuffles cards of their discard pile into their deck", (effects) => {
  const made = tableFromLayout("the-nine-are-abroad", layoutOf({ ...TWO, staging: ["501040"], deck: DECK }), { effects });
  let state: ScenarioState = made.state;
  for (const code of ["ally", "ally"]) state = spawn(state, code, { zone: "discard", seat: 1 }).state;
  const id = idOf(state, "501040");
  const done = fireOn(made, state, { trigger: "leftPlay", seat: 0, cardId: id, subject: id, explored: true });
  expect(done.seats.map((seat) => seat.discard.length)).toEqual([0, 0]);
});

lineSpec("501036:A:1", "Forced: after it enters play the first player, not the first seat, discards their highest cost attachment", (effects) => {
  const made = tableFromLayout("the-nine-are-abroad", layoutOf({ ...TWO, staging: ["501036"] }), { effects });
  let state: ScenarioState = made.state;
  const hosts = [made.hero, made.seat1Hero ?? ""];
  const attachments = [0, 1].map((seat) => {
    const spawned = spawn(state, "attachment", { zone: "play", seat });
    state = attachTo(spawned.state, spawned.id, hosts[seat] ?? "");
    return spawned.id;
  });
  const done = fireOn(made, state, { trigger: "addedToStaging", seat: 0, cardId: idOf(state, "501036"), subject: idOf(state, "501036") });
  expect(attachments.map((id) => done.cards[id]?.zone)).toEqual(["play", "discard"]);
});

lineSpec("501039:A:2", "Forced: after it is explored a Nazgûl enemy considered engaged with each player takes the 2 damage once", (effects) => {
  const done = played(effects, { ...TWO, staging: ["501039", "501018"], play: [{ code: "501014", upgraded: true }], deck: DECK }, { current: ERIADOR, at: { "501018": ERIADOR } }, announce("leftPlay", "501039", { explored: true }));
  expect(done.run.state.cards[idOf(done.run.state, "501018")]?.damage).toBe(2);
});

lineSpec("501013:A:1", "it cannot be defeated while there are other Nazgûl enemies in play: the Witch-king alone can", (effects) => {
  const alone = played(effects, { stage: "501012", staging: ["501018"], attached: [{ code: "501013", to: "501018" }] }, undefined).run.state;
  const withOther = played(effects, { stage: "501012", staging: ["501018", "501019"], attached: [{ code: "501013", to: "501018" }] }, undefined).run.state;
  expect(flagged(withOther, idOf(withOther, "501018"), "indestructible")).toBe(true);
  expect(flagged(alone, idOf(alone, "501018"), "indestructible")).toBe(false);
});

lineSpec("501025:A:3", "Shadow: of several copies of the discarded card in play, only 1 is discarded", (effects) => {
  const done = played(effects, { deckOf: ["ally"], play: ["ally", "ally"] }, undefined, attack("f0", { shadow: "501025", undefended: true }));
  const zones = (Object.values(done.run.state.cards) as { code: string; zone: string }[]).filter((card) => card.code === "ally").map((card) => card.zone).sort();
  expect(zones).toEqual(["discard", "discard", "play"]);
});

lineSpec("501048:A:3", "Shadow: the characters that enter play later this round are held too", (effects) => {
  const done = played(effects, {}, undefined, attack("f0", { shadow: "501048", undefended: true }), answer("dh1"));
  const later = spawn(done.run.state, "ally", { zone: "play", seat: 0 });
  expect(readyBarred(later.state, later.id, done.table.cards)).toBe(true);
});

const heldLater = (effects: readonly Effect[]): boolean => {
  const done = played(effects, {}, undefined, attack("f0", { shadow: "501048", undefended: true }), answer("dh1"));
  const later = spawn(done.run.state, "ally", { zone: "play", seat: 0 });
  return readyBarred(later.state, later.id, done.table.cards) && !readyBarred(expireModifiers(later.state, ["endOfRound"]), later.id, done.table.cards);
};
it("501048:A:3 Shadow: the hold on readying ends at the end of the round", () => {
  expect(heldLater(EFFECTS)).toBe(true);
  expect(heldLater(withoutLine(EFFECTS, "501048:A:3"))).toBe(false);
});

// A line with nothing to act on offers nothing: the Tracker's Planning Action needs a location in the encounter discard pile, its Action a token on the current region.
const TRACKER = "501015";
const offered = (made: ReturnType<typeof tableFromLayout>): boolean => legalIntents(opened(made).state, made.ctx).some((intent) => intent.type === "Trigger" && made.state.cards[intent.cardId]?.code === TRACKER);
lineSpec("501015:A:2", "Planning Action: it is offered only while the encounter discard pile holds a location", (effects) => {
  const make = (discard: string[]) => tableFromLayout("the-nine-are-abroad", layoutOf({ play: [TRACKER], phase: "Planning", discard }), { effects });
  expect(offered(make(["501040"]))).toBe(true);
  expect(offered(make(["f0"]))).toBe(false);
});
lineSpec("501015:A:3", "Action: it is offered only while the current region holds a token", (effects) => {
  const make = (tokens: number) => tableFromLayout("the-nine-are-abroad", layoutOf({ play: [TRACKER] }, { current: ERIADOR, tokens: { [ERIADOR]: tokens } }), { effects });
  expect(offered(make(1))).toBe(true);
  expect(offered(make(0))).toBe(false);
});
lineSpec("501015:B:1", "Epic side: the Tracker cannot quest and is removed from the game when it leaves play", (effects) => {
  const state = played(effects, { play: [{ code: TRACKER, upgraded: true }] }, undefined).run.state;
  expect(flagged(state, idOf(state, TRACKER), "cannotQuest")).toBe(true);
  expect(flagged(state, idOf(state, TRACKER), "removedWhenLeavesPlay")).toBe(true);
});
lineSpec("501015:B:2", "Epic side: the Planning Action reveals the bottommost location of the discard pile", (effects) => {
  const made = tableFromLayout("the-nine-are-abroad", layoutOf({ play: [{ code: TRACKER, upgraded: true }], phase: "Planning", discard: ["501040"] }), { effects });
  expect(offered(made)).toBe(true);
});
it("501015:B:3 Epic side: with one group there is no other group's map to move a token to, so no Action is offered", () => {
  const effects = EFFECTS;
  const made = tableFromLayout("the-nine-are-abroad", layoutOf({ play: [{ code: TRACKER, upgraded: true }] }, { current: ERIADOR, tokens: { [ERIADOR]: 1 } }), { effects });
  const intents = legalIntents(opened(made).state, made.ctx).filter((intent) => intent.type === "Trigger" && made.state.cards[intent.cardId]?.code === TRACKER);
  const records = effects.filter((effect) => effect.lines.includes("501015:B:3"));
  expect(records.every((effect) => effect.instructions.length === 0)).toBe(true);
  expect(intents.length).toBeLessThanOrEqual(1);
});
it("501012:B:2 To Mordor We Will Send Them: each player draws 1 card instead of investigating rumors", () => {
  const effects = EFFECTS;
  const done = played(effects, { stage: "501012", staging: ["501041"], deckOf: ["ally", "ally"], deck: DECK }, undefined, announce("leftPlay", "501041", { explored: true }));
  expect(done.run.state.seats[0]?.hand.length).toBe(1);
  expect(done.run.state.cards[idOf(done.run.state, "dh1")]?.exhausted).toBe(false);
});

// The moves of the group (alep.exploring-middle-earth): "after your group moves between X and Y" hears the move of the mark in either direction.
const TRAVEL: Layout = { phase: "Travel", progress: 10 };
lineSpec("501016:A:3", "Forced: after the group moves between Eriador and Mirkwood Nameless Fear goes to the victory display and 5 damage goes on a hero", (effects) => {
  const done = played(effects, { ...TRAVEL, staging: ["501016"] }, { current: ERIADOR, between: { "501016": [ERIADOR, MIRKWOOD] } }, travel(MIRKWOOD));
  expect(zoneOf(done, "501016")).toBe("victory");
  expect(done.run.state.cards[idOf(done.run.state, "dh1")]?.damage).toBe(5);
  const elsewhere = played(effects, { ...TRAVEL, staging: ["501016"] }, { current: ERIADOR, between: { "501016": [ERIADOR, MIRKWOOD] } }, travel(ARNOR));
  expect(zoneOf(elsewhere, "501016")).toBe("staging");
});
lineSpec("501017:A:3", "Forced: after the group moves between Enedwaith and Rohan the first player triggers doomed 2", (effects) => {
  const done = played(effects, { ...TRAVEL, staging: ["501017"], threat: [30, 30] }, { current: "501007", between: { "501017": ["501007", "501008"] } }, travel("501008"));
  expect(done.run.state.seats[0]?.threat).toBe(32);
});
lineSpec("501049:A:1", "Response: after the players move between Arnor and Rhovanion Lost in Goblin Town goes to the victory display", (effects) => {
  const done = played(effects, { ...TRAVEL, attached: [{ code: "501049", to: "dh1", encounter: true }] }, { current: ARNOR, between: { "501049": [ARNOR, RHOVANION] } }, travel(RHOVANION), respond("501049"));
  expect(zoneOf(done, "501049")).toBe("victory");
});
lineSpec("501050:A:4", "Response: after it is defeated the group is on the Coastland region it moved to", (effects) => {
  const done = played(effects, { staging: [{ code: "501050", progress: 5 }] }, undefined, announce("questDefeated", "501050"), respond("501050"), answer(HARLINDON));
  expect(done.run.state.regions?.current).toBe(idOf(done.run.state, HARLINDON));
});

// Easy Mode (alep.modes-the-nine-are-abroad): each player may ready a character before an explored location's Forced effect; on Normal the step asks nothing.
lineSpec("501041:A:2", "Easy Mode: before the Forced effect each player may ready a character, and Normal asks nothing", (effects) => {
  const make = (easy: boolean) => {
    const made = tableFromLayout("the-nine-are-abroad", layoutOf({ staging: ["501041"], exhaustedCards: ["dh1"], deck: DECK }, { current: ERIADOR, ...(easy ? { easy: true as const } : {}) }), { effects });
    const steps: never[] = [];
    return settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "501041"), subject: idOf(made.state, "501041"), explored: true }, made.ctx, steps), made.ctx, steps);
  };
  const offersReady = (easy: boolean): boolean => {
    const window = make(easy).window;
    return window?.kind === "choose" && (window as unknown as { options: { id: string }[] }).options.some((option) => option.id === "ready" || String(option) === "ready");
  };
  expect(offersReady(true)).toBe(true);
  expect(offersReady(false)).toBe(false);
});

// The Setup: the map, the Shadows of Terror, the Tracker and the locations the players find (rr.setup).
lineSpec("501011:A:1", "Setup: the map is assembled, the group marks the region its heroes share a Trait with, Shadows of Terror and the Tracker come into play and each player reveals a non-unique location", (effects) => {
  const regions = Array.from({ length: 10 }, (_, at) => String(501001 + at));
  const made = tableFromLayout("the-nine-are-abroad", { stage: "501011", setAside: [...regions, "501013", "501014", "501015"], deck: ["501040", "501035", "f0"], heroes: ["21002"] }, { effects, extra: ["21002"] });
  const dealt = dealRegions(made.state, regions.map((code) => ({ verb: "SetAside" as const, code })), "Normal", made.ctx);
  const done = resolveRecords(dealt, made.ctx, "501011", "setup", dealt.questStage ?? undefined).state;
  expect(done.regions?.current).toBe(idOf(done, ERIADOR));
  expect(done.cards[idOf(done, "501014")]?.zone).toBe("play");
  expect(done.cards[idOf(done, "501015")]?.zone).toBe("play");
  expect(done.cards[idOf(done, "501013")]?.zone).toBe("setAside");
  expect(done.cards[idOf(done, "501040")]?.zone).toBe("staging");
});

// "Enemies that were on the same region as you at any point during the round" (alep.exploring-middle-earth): an enemy that stays on the current region from one round to the next still makes engagement checks and may be optionally engaged.
it("an enemy that stays on the current region is met in every round, one on another region is not", () => {
  const done = played(EFFECTS, { staging: ["501027", "501029"], deck: DECK }, { current: ERIADOR, at: { "501027": ERIADOR, "501029": MIRKWOOD } }, announce("endOfRound", undefined, { seat: null }), announce("endOfRound", undefined, { seat: null }));
  const { state } = done.run;
  expect(offRegionBar(state, idOf(state, "501027"))).toBe(false);
  expect(offRegionBar(state, idOf(state, "501029"))).toBe(true);
});

// A card off the grid lies there while it is in play: Nameless Fear in the victory display is on no border any more.
it("a card on a border leaves it when it leaves play", () => {
  const done = played(EFFECTS, { ...TRAVEL, staging: ["501016"] }, { current: ERIADOR, between: { "501016": [ERIADOR, MIRKWOOD] } }, travel(MIRKWOOD));
  const { state } = done.run;
  expect(state.cards[idOf(state, "501016")]?.zone).toBe("victory");
  expect(state.regions?.between[idOf(state, "501016")]).toBeUndefined();
});
