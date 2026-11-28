// Rules: rr.running-out-of-cards, rr.player-elimination, rr.setup, rr.cannot, rr.discard-pile-and-victory-display (data/rules/entries.json); ledger lines 22106:A:1, 22106:B:1, 22106:B:2, 22107:A:1, 22101:A:2, 22099:A:2, 22092:A:3.
// The mordor family's verbs of Under the Ash Mountains on a table of that scenario: the trimmed deck, the elimination of the acting seat, the cards under Hideous Deeps, the encounter side quest picked, the shuffle events cannot make and the cap of the main quest.
import { describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { settle } from "../../engine/machine.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { questRoom, sideQuestRoom } from "../caves/progress.ts";
import { placeOnCurrentSideQuest } from "../wilderland/night-quest.ts";
import { idOf, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { eliminateIfDeckEmpty, hideousDeepsSweep, shuffleUnderIntoDecks, trimDeck } from "./deck.ts";
import { putUnderDial } from "./dial.ts";

const DEEPS = "22101";
const TUNNELS = "22092";
const PATROL = "22099";
const table = (layout: Layout = {}) => tableFromLayout("under-the-ash-mountains", { seats: 1, phase: "Quest", ...layout });
const settled = (made: ReturnType<typeof table>, state: ScenarioState): ScenarioState => settle({ ...syncConstants(state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
const cards = (count: number, seat = 0) => Array.from({ length: count }, () => ({ code: "ally", seat }));
const holding = (state: ScenarioState, stat: "noEventShuffle" | "questProgressCapMain" | "questProgressCap", amount = 1): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: "table", stat, amount, until: "endOfGame" }] });

describe("TrimDeck (22106:A:1)", () => {
  it("discards from the top until 40 cards are left, and leaves a smaller deck alone", () => {
    const big = table({ deckOf: cards(45) });
    const trimmed = trimDeck(big.state, { verb: "TrimDeck", count: 40 }, { seat: 0, sourceId: null });
    expect([trimmed.seats[0]?.deck.length, trimmed.seats[0]?.discard.length]).toEqual([40, 5]);
    expect(trimmed.seats[0]?.deck).toEqual(big.state.seats[0]?.deck.slice(5));
    const small = table({ deckOf: cards(30) });
    expect(trimDeck(small.state, { verb: "TrimDeck", count: 40 }, { seat: 0, sourceId: null })).toBe(small.state);
  });
});

describe("EliminateIfDeckEmpty (22106:B:2)", () => {
  it("eliminates the acting seat only, whatever the deck of the other seat holds", () => {
    const made = table({ seats: 2, deckOf: [{ code: "ally", seat: 1 }] });
    const steps: never[] = [];
    expect(eliminateIfDeckEmpty(made.state, { seat: 1, sourceId: null }, steps).seats[1]?.eliminated).toBeFalsy();
    const empty = eliminateIfDeckEmpty(made.state, { seat: 0, sourceId: null }, steps);
    expect([empty.seats[0]?.eliminated, Boolean(empty.seats[1]?.eliminated)]).toEqual([true, false]);
  });
});

describe("ShuffleUnderIntoDecks and the sweep of a Hideous Deeps that left play (22101:A:2)", () => {
  const put = (layout: Layout = {}) => {
    const made = table({ staging: [DEEPS], deckOf: cards(6), ...layout });
    const deeps = idOf(made.state, DEEPS);
    return { made, deeps, state: putUnderDial(made.state, { verb: "PutUnderDial", count: 3 }, { seat: 0, sourceId: deeps }) };
  };

  it("puts each card under it back into its owner's deck, even when the Deeps lies in the discard pile", () => {
    const { deeps, state } = put();
    const gone = moveCard(state, deeps, { zone: "encounterDiscard" });
    const back = shuffleUnderIntoDecks(gone, { seat: 0, sourceId: deeps });
    expect([back.seats[0]?.deck.length, Object.values(back.cards).filter((card) => card.zone === "under").length]).toEqual([6, 0]);
  });

  it("gives the cards to the discard pile when it leaves play another way, and waits for its own Forced effect", () => {
    const { made, deeps, state } = put();
    const gone = moveCard(state, deeps, { zone: "encounterDiscard" });
    const swept = hideousDeepsSweep(gone);
    expect([swept.seats[0]?.discard.length, swept.seats[0]?.deck.length, where(swept, DEEPS)]).toEqual([3, 3, "encounterDiscard"]);
    const waiting = { ...gone, pendingEvents: [{ trigger: "activeExplored" as const, seat: null, subject: deeps }] } as ScenarioState;
    expect(Object.values(hideousDeepsSweep(waiting).cards).filter((card) => card.zone === "under").length).toBe(3);
    expect(settled(made, gone).seats[0]?.discard.length).toBe(3);
  });

  it("gives the cards of an eliminated seat to its discard pile, not its deck (rr.player-elimination)", () => {
    const { deeps, state } = put({ seats: 2, deckOf: [...cards(6), ...cards(6, 1)] });
    const second = putUnderDial(state, { verb: "PutUnderDial", count: 2 }, { seat: 1, sourceId: deeps });
    const out = { ...second, seats: second.seats.map((seat, index) => (index === 1 ? { ...seat, eliminated: true } : seat)) };
    const back = shuffleUnderIntoDecks(out, { seat: 0, sourceId: deeps });
    expect([back.seats[0]?.deck.length, back.seats[1]?.deck.length, back.seats[1]?.discard.length]).toEqual([6, 4, 2]);
  });

  it("leaves the cards where they are while the Deeps is in play", () => {
    const { state } = put();
    expect(hideousDeepsSweep(state)).toBe(state);
  });
});

describe("noEventShuffle (22106:B:1): an event card shuffles no discard pile into a deck", () => {
  it("an event leaves the discard pile alone while the table holds the flag, shuffles it without, and an ally source shuffles it with the flag", () => {
    const made = table({ hand: ["event", "ally"], deckOf: cards(2) });
    const withDiscard = moveCard(made.state, made.state.seats[0]!.deck[0]!, { zone: "discard", seat: 0 });
    const free = (state: ScenarioState): ScenarioState => ({ ...state, modifiers: state.modifiers.filter((modifier) => modifier.stat !== "noEventShuffle") });
    const sourceOf = (code: string) => Object.values(withDiscard.cards).find((card) => card.code === code)!.id;
    const verb = { verb: "ShuffleDiscardIntoDeck" } as const;
    // The stage 1 card of the table holds the flag already (22106:B:1).
    expect(withDiscard.modifiers.some((modifier) => modifier.stat === "noEventShuffle")).toBe(true);
    expect(run(made, withDiscard, verb, { sourceId: sourceOf("event") }).seats[0]?.discard.length).toBe(1);
    expect(run(made, free(withDiscard), verb, { sourceId: sourceOf("event") }).seats[0]?.discard.length).toBe(0);
    expect(run(made, withDiscard, verb, { sourceId: sourceOf("ally") }).seats[0]?.discard.length).toBe(0);
  });
});

describe("questProgressCapMain (22099:A:2) and noProgressPlaced on a side quest (22092:A:3)", () => {
  it("a current side quest takes progress with no cap while the cap is for the main quest, and the main quest keeps it", () => {
    const made = table({ staging: [PATROL, TUNNELS] });
    expect(questRoom(made.state)).toBe(5);
    expect(sideQuestRoom(made.state)).toBe(Number.MAX_SAFE_INTEGER);
    // The Patrol out of play: a cap held alone bounds a side quest as the main quest.
    const alone = holding(table().state, "questProgressCap", 5);
    expect([questRoom(alone), sideQuestRoom(alone)]).toEqual([5, 5]);
  });

  it("progress that a side quest cannot take is lost", () => {
    const made = table({ staging: [TUNNELS] });
    const quest = idOf(made.state, TUNNELS);
    const current = (state: ScenarioState): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: quest, sourceId: quest, stat: "currentQuest", amount: 1, until: "endOfGame" }] });
    const lost = placeOnCurrentSideQuest(current(made.state), 2, made.ctx.cards, []);
    expect([lost.remaining, lost.state.cards[quest]?.progress]).toEqual([0, 0]);
    const three = placeOnCurrentSideQuest(current(syncConstants(updateCard(made.state, quest, { resources: 3 }), made.ctx)), 2, made.ctx.cards, []);
    expect(three.state.cards[quest]?.progress).toBe(2);
  });
});
