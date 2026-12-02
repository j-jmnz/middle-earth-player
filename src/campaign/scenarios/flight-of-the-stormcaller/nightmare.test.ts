// Rules: dcce.stormcallers-area, dcce.stormcallers-area-stages, dcce.heading, dcce.sailing-tests, dcce.boarding, dcce.ship-objectives, dcce.ship-enemies, rr.damage, rr.cannot, rr.effects, rr.travel, rr.shadow-effects, rr.lasting-effects (data/rules/entries.json).
// The Flight of the Stormcaller Nightmare deck (9049) on the scenario's scene of plain-number heroes (test/scenarios/flight-of-the-stormcaller/scene.ts): a test for each record, titled with its printed line, run again without the
// records of the line (it must fail). Lines: 904901:A:2, 904902:A:1, 904903:A:1, 904903:A:2, 904903:A:3, 904904:A:1, 904904:A:2, 904905:A:1, 904905:A:2, 904906:A:1, 904906:A:2, 904907:A:2, 904907:A:3, 904908:A:1, 904908:A:2.
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { areaOf } from "../../../rules/families/stormcaller/zone.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { attachBlocked } from "../../../rules/interpret/restrictions.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { revealFromTop, revealedTop } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { CODES, finish, flightFight, flightNextRound, flightQuest, legalIntents, flightTable, idOf, idsOf, loadFlightWorld, send, start, type FlightLayout, type FlightTable, type FlightWorld } from "../../../../test/scenarios/flight-of-the-stormcaller/scene.ts";

let world: FlightWorld;

beforeAll(async () => {
  const loaded = await loadFlightWorld();
  const cards = new Map(loaded.cards);
  cards.set("attachment", definePrinted({ code: "attachment", name: "attachment", type: "attachment", sphere: "neutral", cost: 0 }));
  cards.set("brute", definePrinted({ code: "brute", name: "brute", type: "enemy", ship: "enemy", traits: ["Corsair", "Ship"], threat: 2, engagementCost: 50, attack: 6, defense: 1, health: 5 }));
  cards.set("sq", definePrinted({ code: "sq", name: "sq", type: "encounter-side-quest", questPoints: 9 }));
  cards.set("sym", definePrinted({ code: "sym", name: "sym", type: "treachery", keywords: { sailingSuccess: 1 } }));
  world = { ...loaded, cards };
});

const N = { setup: "904901", raider: "904902", tide: "904903", venom: "904904", jetties: "904905", inlet: "904906", dark: "904907", getaway: "904908" } as const;
// The lines a check leaves out: those of the records `lineSpec` took away.
const without = (effects: readonly Effect[], line: string): readonly string[] => (effects === EFFECTS ? [] : [line]);
const make = (effects: readonly Effect[], line: string, layout: FlightLayout = {}) => flightTable(world, { ...layout, without: without(effects, line) });
const card = (state: ScenarioState, code: string, at = 0) => state.cards[idsOf(state, code)[at] ?? ""];

lineSpec("904901:A:2", "the main quest gets the Stormcaller's remaining hit points as quest points while the players are at the Stormcaller's stage, and nothing at another stage", (effects) => {
  const same = make(effects, "904901:A:2", { stage: "12013", caller: 2, nightmare: N.setup });
  const other = make(effects, "904901:A:2", { stage: "12013", caller: 3, nightmare: N.setup });
  const points = (made: ReturnType<typeof make>) => modifiedStat(made.state, made.state.cards[idOf(made.state, "12013")]!, "questPoints", world.cards);
  const base = points(other);
  const hurt = { ...same, state: syncConstants(updateCard(same.state, same.caller, { damage: 2 }), same.ctx) };
  const hitPoints = world.cards.get(CODES.stormcallerOriginal)?.health ?? 0;
  expect(hitPoints).toBeGreaterThan(2);
  expect(points(same)).toBe(base + hitPoints);
  expect(points(hurt)).toBe(base + hitPoints - 2);
});

lineSpec("904902:A:1", "a Ship enemy engaged with the same player gets +1 Threat, +1 Attack, +1 Defense and its Threat counts in the staging total; a Ship engaged with another player, or the Raider in the staging area, gives nothing", (effects) => {
  const stats = (state: ScenarioState) => (["threat", "attack", "defense"] as const).map((stat) => modifiedStat(state, card(state, "ship")!, stat, world.cards));
  const engaged = make(effects, "904902:A:1", { engaged: [N.raider, "ship"] });
  expect(stats(engaged.state)).toEqual([3, 2, 2]);
  expect(stagingThreat(engaged.state, world.cards)).toBe(3);
  const other = make(effects, "904902:A:1", { seats: 2, engaged: [N.raider, { code: "ship", seat: 1 }] });
  expect(stats(other.state)).toEqual([2, 1, 1]);
  expect(stagingThreat(other.state, world.cards)).toBe(0);
  const staged = make(effects, "904902:A:1", { staging: [N.raider], engaged: ["ship"] });
  expect(stats(staged.state)).toEqual([2, 1, 1]);
});

lineSpec("904903:A:1", "Tide-runner cannot have attachments (the Boarding 1 keyword line is the card's keyword)", (effects) => {
  const made = make(effects, "904903:A:1", { staging: [N.tide] });
  expect(attachBlocked(made.state, made.ctx, idOf(made.state, N.tide), "attachment")).toBe(true);
});

lineSpec("904904:A:1", "Venom's Bite cannot have attachments (the Boarding 2 keyword line is the card's keyword)", (effects) => {
  const made = make(effects, "904904:A:1", { staging: [N.venom] });
  expect(attachBlocked(made.state, made.ctx, idOf(made.state, N.venom), "attachment")).toBe(true);
});

// The card is revealed from the top and the choices it opens are answered with `pick` (the first option by default).
const revealedPicking = (made: { state: ScenarioState; ctx: FlightTable["ctx"] }, code: string, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, pick).state;
};
const callerProgress = (state: ScenarioState): number => state.cards[areaOf(state)?.stage ?? ""]?.progress ?? 0;

lineSpec("904903:A:2", "off-course Tide-runner also counts in the staging area (its Threat is in the total) and in the Stormcaller's area (a Ship enemy there for Sahir's Getting Away!), and on-course it does neither", (effects) => {
  const off = make(effects, "904903:A:2", { engaged: [N.tide], heading: "Cloud", deck: ["f0"] });
  const on = make(effects, "904903:A:2", { engaged: [N.tide], heading: "Sun", deck: ["f0"] });
  expect(stagingThreat(off.state, world.cards)).toBe(4);
  expect(stagingThreat(on.state, world.cards)).toBe(0);
  // Sahir's Getting Away! places 1 progress on the Stormcaller's stage for each Ship enemy in its area (the Stormcaller is one).
  const progress = (made: ReturnType<typeof make>) => callerProgress(revealedTop(made, N.getaway));
  expect(progress(off)).toBe(progress(on) + 1);
});

lineSpec("904903:A:3", "When Revealed: the first player either has a chosen player engage Tide-runner, or adds it to the Stormcaller's area where it gains surge", (effects) => {
  const engage = revealedPicking(make(effects, "904903:A:3", { deck: ["f0", "f0"] }), N.tide, () => "engage");
  expect(card(engage, N.tide)).toMatchObject({ zone: "engaged", controller: 0 });
  expect(card(engage, "f0")?.zone).toBe("encounterDeck");
  const area = revealedPicking(make(effects, "904903:A:3", { deck: ["f0", "f0"] }), N.tide, () => "area");
  expect(card(area, N.tide)?.zone).toBe("stormcallerArea");
  expect(card(area, "f0")?.zone).not.toBe("encounterDeck");
});

// The first player commits both heroes to the Sailing test of stage 2 with Venom's Bite and a card with a success symbol on top of the deck; the winds have shifted off-course, and `want` is the answer to the one success symbol.
function sailed(effects: readonly Effect[], line: string, want: "shift" | "keep"): ScenarioState {
  const made = make(effects, line, { stage: "12013", caller: 3, deck: [N.venom, "sym", "f0", "f0"] });
  const asked = settle({ ...made.state, mode: "questCommit", window: null }, made.ctx, []);
  expect(asked.sea?.sailing).toEqual({ step: "ask" });
  const pick = (state: ScenarioState) => (state.window?.kind === "choose" && state.window.options.includes(want) ? want : state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "");
  return finish(send(start({ ...asked, activeSeat: 0 }), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx), made.ctx, pick).state;
}

lineSpec("904904:A:2", "Venom's Bite discarded by a Sailing test is put into play when the test is over: in the staging area for an off-course heading, in the Stormcaller's area for an on-course one (the heading after the test's shifts)", (effects) => {
  const kept = sailed(effects, "904904:A:2", "keep");
  expect(card(kept, N.venom)?.zone).toBe("staging");
  const shifted = sailed(effects, "904904:A:2", "shift");
  expect(card(shifted, N.venom)?.zone).toBe("stormcallerArea");
});

lineSpec("904905:A:1", "When Revealed: off-course Sharp Jetties becomes the active location and the old one goes back to the staging area; on-course it stays in the staging area", (effects) => {
  const off = revealedTop(make(effects, "904905:A:1", { heading: "Cloud", active: "place", deck: ["f0"] }), N.jetties);
  expect(card(off, N.jetties)?.zone).toBe("activeLocation");
  expect(card(off, "place")?.zone).toBe("staging");
  const on = revealedTop(make(effects, "904905:A:1", { heading: "Sun", active: "place", deck: ["f0"] }), N.jetties);
  expect(card(on, N.jetties)?.zone).toBe("staging");
  expect(card(on, "place")?.zone).toBe("activeLocation");
});

// Both heroes quest with Sharp Jetties as the active location (nothing in the staging area): the progress they place on it is the effect's X. `want` answers the first player's choice.
const choosing = (want: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(want) ? want : (state.window.options[0] ?? "")) : "");
function questedOnJetties(effects: readonly Effect[], want: string, layout: FlightLayout = {}) {
  const made = make(effects, "904905:A:2", { phase: "Quest", active: N.jetties, progress: 5, ...layout });
  return { made, state: flightQuest(made, made.state, choosing(want)).state };
}

lineSpec("904905:A:2", "Forced: after progress is placed on Sharp Jetties the first player removes that much progress from the current quest, or deals that much damage to each Ship objective", (effects) => {
  const placed = card(questedOnJetties(effects, "damage").state, N.jetties)?.progress ?? 0;
  expect(placed).toBeGreaterThan(0);
  const removed = questedOnJetties(effects, "quest");
  expect(removed.state.cards[idOf(removed.state, "12012")]?.progress).toBe(5 - placed);
  expect(card(removed.state, CODES.dreamChaser)?.damage ?? 0).toBe(0);
  const hurt = questedOnJetties(effects, "damage");
  expect(card(hurt.state, CODES.dreamChaser)?.damage).toBe(placed);
  expect(hurt.state.cards[idOf(hurt.state, "12012")]?.progress).toBe(5);
});

lineSpec("904905:A:2", "Forced: the quest option is read on the current quest, a side quest when one is the current quest, not on the main quest card", (effects) => {
  const made = make(effects, "904905:A:2", { phase: "Quest", active: N.jetties, progress: 0, staging: [{ code: "sq", progress: 4 }] });
  const sideQuest = idOf(made.state, "sq");
  const state = syncConstants({ ...made.state, sideQuests: true, modifiers: [...made.state.modifiers, { instanceId: sideQuest, sourceId: sideQuest, stat: "currentQuest" as const, amount: 1, until: "endOfPhase" as const }] }, made.ctx);
  const run = flightQuest(made, state, choosing("quest"));
  const placed = card(run.state, N.jetties)?.progress ?? 0;
  expect(placed).toBeGreaterThan(0);
  expect(run.state.cards[sideQuest]?.progress).toBe(4 - Math.min(4, placed));
});

lineSpec("904906:A:1", "while Cliffside Inlet is in the staging area the main quest gets +2 quest points, and not while it is the active location", (effects) => {
  const points = (layout: FlightLayout) => {
    const made = make(effects, "904906:A:1", layout);
    return modifiedStat(made.state, made.state.cards[idOf(made.state, "12012")]!, "questPoints", world.cards);
  };
  const base = points({});
  expect(points({ staging: [N.inlet] })).toBe(base + 2);
  expect(points({ active: N.inlet })).toBe(base);
});

// The Travel step with Cliffside Inlet in the staging area: the state after the players travel there, or null when the engine offers no such travel.
function traveled(effects: readonly Effect[], layout: FlightLayout): ScenarioState | null {
  const made = make(effects, "904906:A:2", { phase: "Travel", staging: [N.inlet], ...layout });
  const id = idOf(made.state, N.inlet);
  if (!legalIntents(made.state, made.ctx).some((intent) => intent.type === "Travel")) return null;
  return finish(send(start(made.state), { type: "Travel", locationId: id }, made.ctx), made.ctx).state;
}

lineSpec("904906:A:2", "Travel: cards are discarded from the top of the encounter deck until a Ship enemy is discarded and it is put into play in the Stormcaller's area", (effects) => {
  const state = traveled(effects, { deck: ["f0", "ship"] });
  expect(state).not.toBeNull();
  expect(card(state!, "ship")?.zone).toBe("stormcallerArea");
  expect(card(state!, "f0")?.zone).toBe("encounterDiscard");
  expect(card(state!, N.inlet)?.zone).toBe("activeLocation");
});

lineSpec("904906:A:2", "Travel: a deck that runs out is shuffled with its discard pile first, and the players cannot travel there when no Ship enemy is in the deck or the discard pile (rr.travel)", (effects) => {
  const reshuffled = traveled(effects, { deck: ["f0"], discard: ["ship"] });
  expect(reshuffled).not.toBeNull();
  expect(card(reshuffled!, "ship")?.zone).toBe("stormcallerArea");
  expect(traveled(effects, { deck: ["f0"], discard: ["f3"] })).toBeNull();
});

// The enemy of the fight struck the first player this many times (an additional attack is one more).
const attacksBy = (fight: ReturnType<typeof flightFight>, enemy: string): number => {
  const id = idOf(fight.run.state, enemy);
  return fight.run.steps.filter((step) => step.kind === "strike" && step.side === "enemy" && step.enemyId === id).length;
};
const shadowsOn = (state: ScenarioState, id: string): number => Object.values(state.cards).filter((held) => held.zone === "shadow" && held.host === id).length;

describe("904907:A:2 the shadow effects stay uncancelable until the end of the round and no longer after it, and each Ship enemy is dealt its shadow card once", () => {
  lineSpec("904907:A:2", "When Revealed: 1 shadow card to each Ship enemy in play (engaged, staging, Stormcaller's area) and no shadow effect can be canceled until the end of the round, and again after the round has ended", (effects) => {
    const made = make(effects, "904907:A:2", { engaged: ["ship"], staging: ["ship"], area: ["ship"], deck: ["f0", "f0", "f0", "f0", "f0"] });
    const state = revealedTop(made, N.dark);
    for (const id of idsOf(state, "ship")) expect([state.cards[id]?.zone, shadowsOn(state, id)], id).toEqual([state.cards[id]?.zone, 1]);
    expect(flagged(state, "table", "allShadowsUncancelable")).toBe(true);
    const later = flightNextRound(made, state);
    expect(later.round).toBeGreaterThan(state.round);
    expect(flagged(later, "table", "allShadowsUncancelable")).toBe(false);
  });
});

lineSpec("904907:A:3", "Shadow: the attacking enemy makes an additional attack after this one", (effects) => {
  const fight = flightFight(world, N.dark, "f3", { without: without(effects, "904907:A:3") }, { undefended: true });
  expect(attacksBy(fight, "f3")).toBe(2);
});

lineSpec("904908:A:1", "When Revealed: 1 progress on the Stormcaller's stage for each Ship enemy in its area, then the first player shifts the heading off-course or adds 8 Threat to the staging area until the end of the phase", (effects) => {
  const layout: FlightLayout = { area: ["ship"], deck: ["f0"] };
  const before = callerProgress(make(effects, "904908:A:1", layout).state);
  const shifted = revealedPicking(make(effects, "904908:A:1", layout), N.getaway, choosing("heading"));
  // The Stormcaller and the Ship enemy are the two Ship enemies of its area.
  expect(callerProgress(shifted)).toBe(before + 2);
  expect(shifted.sea?.heading).not.toBe("Sun");
  expect(stagingThreat(shifted, world.cards)).toBe(0);
  const threat = make(effects, "904908:A:1", layout);
  const raised = revealedPicking(threat, N.getaway, choosing("threat"));
  expect(raised.sea?.heading).toBe("Sun");
  expect(stagingThreat(raised, world.cards)).toBe(8);
});

lineSpec("904908:A:1", "When Revealed: at the worst heading only the 8 Threat is offered (a shift off-course would change nothing)", (effects) => {
  const offered: string[][] = [];
  const state = revealedPicking(make(effects, "904908:A:1", { heading: "Storm", deck: ["f0"] }), N.getaway, (open) => {
    if (open.window?.kind === "choose") offered.push([...open.window.options]);
    return choosing("threat")(open);
  });
  expect(offered.flat()).not.toContain("heading");
  expect(stagingThreat(state, world.cards)).toBe(8);
});

// An enemy attacks with Sahir's Getting Away! as its shadow: the Stormcaller's progress at the end, with the damage of the attack dealt to `target` (a Ship objective, or a hero).
function attackedWith(effects: readonly Effect[], options: { defender?: string; undefended?: string; by?: string }) {
  const fight = flightFight(world, N.getaway, options.by ?? "brute", { without: without(effects, "904908:A:2") }, options.defender ? { defender: (made) => idOf(made.state, CODES.dreamChaser) } : { undefended: true, ...(options.undefended ? { lands: { [options.by ?? "brute"]: options.undefended } } : {}) });
  return { fight, progress: callerProgress(fight.run.state) - callerProgress(fight.start) };
}

lineSpec("904908:A:2", "Shadow: 1 progress on the Stormcaller's stage if the attack dealt damage to a Ship objective, whether it defended or the attack was undefended on it, and none for damage to a hero", (effects) => {
  const ship = attackedWith(effects, { defender: "ship" });
  expect(card(ship.fight.run.state, CODES.dreamChaser)?.damage).toBeGreaterThan(0);
  expect(ship.progress).toBe(1);
  const undefended = attackedWith(effects, { undefended: CODES.dreamChaser });
  expect(card(undefended.fight.run.state, CODES.dreamChaser)?.damage).toBeGreaterThan(0);
  expect(undefended.progress).toBe(1);
  const hero = attackedWith(effects, { by: "f3" });
  expect(hero.progress).toBe(0);
});
