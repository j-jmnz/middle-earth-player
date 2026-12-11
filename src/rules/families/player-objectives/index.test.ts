// Rules: alep.faq-player-objectives, rr.setup (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1.
// Player objectives: set aside by the deal, put into play at the end of Setup, opted in to by each player in turn, and used on side B only by the players that opted in.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { RECORDS } from "../../../effects/authored/families/player-objectives.ts";
import { codes, fixtureDefinition } from "../../core/test-fixture.ts";
import { definePrinted } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { PlayerIntent } from "../../core/intents.ts";
import { legalIntents, reduce, startScenario } from "../../engine/reduce.ts";
import { optedInSeats } from "./opt-in.ts";

const filler = codes("f", 20);
const hero = (code: string, traits: string[], threat = 10) => definePrinted({ code, name: code, type: "hero", sphere: "neutral", threat, willpower: 1, attack: 1, defense: 1, health: 4, traits });
const objective = (code: string) => definePrinted({ code, name: code, type: "player-objective" });
const cards = new Map([
  ...["307021", "308011", "309050", "310084"].map((code) => [code, objective(code)] as const),
  ...filler.map((code) => [code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 })] as const),
  ["stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 })],
  ["h-istari", hero("h-istari", ["Istari"], 10)],
  ["h-ranger", hero("h-ranger", ["Ranger"], 10)],
  ["h-dwarf", hero("h-dwarf", ["Dwarf"], 10)],
  ["h-isengard", hero("h-isengard", ["Isengard"], 10)],
]);
// A side B Action every opted-in player may use: what a later pack writes for the card (the shape the family bars by opt-in).
const SIDE_B: Effect = { id: "307021:action:1", cardCode: "307021", lines: ["307021:B:1"], timing: "action", anyPlayer: true, instructions: [{ verb: "DrawForOptedIn" }] };
const ctx = { effects: [...RECORDS, SIDE_B], cards };

function start(decks: readonly (readonly string[])[], heroes: readonly (readonly string[])[], seed = 5): ScenarioState {
  return startScenario(
    { seatCount: decks.length as 1 | 2, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: decks.map((deck, index) => ({ heroes: heroes[index] ?? ["h-dwarf"], deck })), encounterDeck: [], questDeck: ["stage"] },
    ctx,
  );
}

function send(state: ScenarioState, intent: PlayerIntent): ScenarioState {
  const result = reduce(state, intent, ctx);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

// Keeps the opening hands, then answers each opt-in question with the choice of that seat (an unlisted seat stays out).
function played(state: ScenarioState, choices: Readonly<Record<number, string>> = {}): ScenarioState {
  let next = state;
  for (let guard = 0; guard < 40; guard += 1) {
    if (next.window?.kind === "mulligan") next = send(next, { type: "Keep" });
    else if (next.window?.kind === "choose") next = send(next, { type: "Choose", optionId: choices[next.window.seat] ?? "stayOut" });
    else break;
  }
  return next;
}

const objectiveOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code && card.zone === "play");

describe("alep.faq-player-objectives: where a player objective waits", () => {
  it("is set aside by the deal, out of the deck and the opening hand", () => {
    const state = start([["307021", ...filler]], [["h-dwarf"]]);
    const card = Object.values(state.cards).find((entry) => entry.code === "307021");
    expect(card).toMatchObject({ zone: "setAside", owner: 0 });
    expect(state.seats[0].deck.length + state.seats[0].hand.length).toBe(20);
  });

  it("comes into play only after the opening hands, showing side A, and flips once the players answered (307021:A:1)", () => {
    const state = start([["307021", ...filler]], [["h-dwarf"]]);
    expect(objectiveOf(state, "307021")).toBeUndefined();
    const kept = send(state, { type: "Keep" });
    const asked = kept.window;
    expect(asked?.kind).toBe("choose");
    expect(objectiveOf(kept, "307021")).toMatchObject({ controller: 0, face: "A" });
    expect(objectiveOf(played(state), "307021")?.face).toBe("B");
  });

  it("puts one copy of a title into play for the table when two decks hold it", () => {
    const state = played(start([["307021", ...filler], ["307021", ...filler]], [["h-dwarf"], ["h-dwarf"]]), { 0: "optIn", 1: "optIn" });
    const copies = Object.values(state.cards).filter((card) => card.code === "307021");
    expect(copies.filter((card) => card.zone === "play")).toHaveLength(1);
    expect(copies.filter((card) => card.zone === "setAside")).toHaveLength(1);
    expect(optedInSeats(state, objectiveOf(state, "307021")?.id ?? "")).toEqual([0, 1]);
  });
});

describe("307021:A:1 Keep It Secret: each player may opt in", () => {
  it("asks each player in turn; a player that stays out is not opted in, and the card flips", () => {
    const state = played(start([["307021", ...filler], filler], [["h-dwarf"], ["h-dwarf"]]), { 0: "stayOut", 1: "optIn" });
    const card = objectiveOf(state, "307021");
    expect(optedInSeats(state, card?.id ?? "")).toEqual([1]);
    expect(card?.face).toBe("B");
    // The token costs no threat.
    expect(state.seats[1].threat).toBe(10);
  });
});

describe("308011:A:1 Rods of the Five and 309050:A:1 Tower of Orthanc: opt in by raising threat by X", () => {
  it("Rods: X is 5 minus the Istari heroes the players control, counting every player's", () => {
    const state = played(start([["308011", ...filler], filler], [["h-istari", "h-dwarf"], ["h-istari"]]), { 0: "optIn", 1: "optIn" });
    // Two Istari heroes among the players: X = 3, whoever the heroes belong to.
    expect(state.seats[0].threat).toBe(20 + 3);
    expect(state.seats[1].threat).toBe(10 + 3);
  });

  it("Rods: a player that stays out pays nothing", () => {
    const state = played(start([["308011", ...filler], filler], [["h-dwarf"], ["h-dwarf"]]), { 0: "optIn" });
    expect(state.seats[0].threat).toBe(10 + 5);
    expect(state.seats[1].threat).toBe(10);
    expect(optedInSeats(state, objectiveOf(state, "308011")?.id ?? "")).toEqual([0]);
  });

  it("Tower: X is 3 minus the Isengard heroes, at least 0", () => {
    const none = played(start([["309050", ...filler]], [["h-dwarf"]]), { 0: "optIn" });
    expect(none.seats[0].threat).toBe(10 + 3);
    const many = played(start([["309050", ...filler]], [["h-isengard", "h-isengard", "h-isengard", "h-isengard"]]), { 0: "optIn" });
    expect(many.seats[0].threat).toBe(40);
  });
});

describe("310084:A:1 Masters of the Forest", () => {
  it("a player with no Woodman, Ranger or Wose hero cannot opt in, and is not asked", () => {
    const state = played(start([["310084", ...filler]], [["h-dwarf"]]), { 0: "optIn" });
    expect(optedInSeats(state, objectiveOf(state, "310084")?.id ?? "")).toEqual([]);
    expect(objectiveOf(state, "310084")?.face).toBe("B");
    expect(state.seats[0].threat).toBe(10);
  });

  it("opting in raises threat by 2 plus 2 for each hero without those traits, and each opted-in player draws 1 for each other", () => {
    const decks = [["310084", ...filler], filler] as const;
    const heroes = [["h-ranger", "h-dwarf"], ["h-ranger"]] as const;
    const base = played(start(decks, heroes), { 0: "stayOut", 1: "stayOut" });
    const state = played(start(decks, heroes), { 0: "optIn", 1: "optIn" });
    expect(state.seats[0].threat - base.seats[0].threat).toBe(4);
    expect(state.seats[1].threat - base.seats[1].threat).toBe(2);
    // Two opted in: each draws 1.
    for (const seat of [0, 1]) expect(state.seats[seat].hand.length - base.seats[seat].hand.length).toBe(1);
  });

  it("a player that opted in alone draws nothing, and one that stayed out draws nothing", () => {
    const decks = [["310084", ...filler], filler] as const;
    const heroes = [["h-ranger"], ["h-ranger"]] as const;
    const state = played(start(decks, heroes), { 0: "optIn", 1: "stayOut" });
    const base = played(start(decks, heroes), { 0: "stayOut", 1: "stayOut" });
    expect(state.seats[0].hand.length).toBe(base.seats[0].hand.length);
    expect(state.seats[1].hand.length).toBe(base.seats[1].hand.length);
  });
});

describe("alep.faq-player-objectives: who triggers a side B ability", () => {
  const triggers = (state: ScenarioState, seat: number) => legalIntents({ ...state, activeSeat: seat }, ctx).filter((intent) => intent.type === "Trigger" && intent.effectId === SIDE_B.id);

  it("only a player that opted in is offered the Action, whoever controls the card (a player that stayed out cannot)", () => {
    let state = played(start([["307021", ...filler], filler], [["h-dwarf"], ["h-dwarf"]]), { 0: "optIn", 1: "stayOut" });
    // Open the resource-phase Action window for every seat.
    for (let guard = 0; guard < 6 && state.window?.kind !== "pass"; guard += 1) state = send(state, { type: "Pass" });
    expect(state.window?.kind).toBe("pass");
    expect(triggers(state, 0)).toHaveLength(1);
    expect(triggers(state, 1)).toHaveLength(0);
    const refused = reduce({ ...state, activeSeat: 1 }, { type: "Trigger", cardId: objectiveOf(state, "307021")?.id ?? "", effectId: SIDE_B.id }, ctx);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toContain("opted in");
  });

  it("a player that opted in uses it although another player controls the card", () => {
    let state = played(start([["307021", ...filler], filler], [["h-dwarf"], ["h-dwarf"]]), { 0: "stayOut", 1: "optIn" });
    for (let guard = 0; guard < 6 && state.window?.kind !== "pass"; guard += 1) state = send(state, { type: "Pass" });
    expect(triggers(state, 0)).toHaveLength(0);
    expect(triggers(state, 1)).toHaveLength(1);
  });
});
