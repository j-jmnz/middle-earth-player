// Rules: alep.bree-landers-deck, alep.bree-landers-player (data/rules/entries.json). One test for each sentence of the rules sheet about the Bree-landers player, solo and two-handed, and the reads that
// sentence reaches: the deal, the threat mirror, the first player token, elimination, the mulligan, whose decision a window is, per-player values and the reveal count. The Bree-landers are the scenario's cards.
import { describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../../scripts/data/load-scenarios.ts";
import { loadPrinted } from "../../../../../test/harness/catalog.ts";
import { setupInstructions } from "../../../../catalog/scenario-data.ts";
import { byCode, cardMap, expectOk, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { ruleCause } from "../../../core/cause.ts";
import { destroyCard } from "../../../core/destroy.ts";
import { eliminateEmpties, eliminateSeat, eliminationLevel, loseWhenLeftPlay, NO_SEATS_REMAIN, raiseEliminates } from "../../../core/eliminate.ts";
import { pileOf } from "../../../core/piles.ts";
import { definePrinted, isPlayerCard, printedOf } from "../../../core/printed.ts";
import { livingSeats, type ScenarioState } from "../../../core/state.ts";
import { lowerThreat, raiseThreat } from "../../../core/threat-dial.ts";
import { moveCard, spawn } from "../../../core/zones.ts";
import { checkState } from "../../../engine/state-version.ts";
import { showedHidden } from "../../../engine/undo.ts";
import { legalIntents, reduce, senderOf, startScenario, type PlayerIntent, type ReduceContext } from "../../../engine/reduce.ts";
import { drawMany } from "../../../interpret/interpret.ts";
import { passFirstPlayer } from "../../burden/effects.ts";
import { doomed, takeFirstPlayer } from "../../play/control.ts";
import { seatThreat } from "../../play/hooks.ts";
import { createBreeLandersDeck, putBreeLanderIntoPlay } from "./deal.ts";
import { humanSeats } from "../../../core/seats.ts";
import { BREE_OBJECTIVE as OBJECTIVE, BREE_SET, WOLFSBANE_JACK as JACK } from "./seat.ts";

// What the scenario's Setup sets aside of the Bree-landers set, copy by copy, as its data deals it.
const PRINTED = await loadPrinted(["309051", "309052", "309053", "309054", "309055", "309056", "309057", "309058"]);
const SET_ASIDE = setupInstructions(loadAnyScenario("fangs-in-the-dark")).flatMap((step) => ("code" in step && step.code != null && PRINTED.has(step.code) ? [step.code] : []));
const DECK_CODES = SET_ASIDE.filter((code) => code !== JACK && code !== OBJECTIVE).sort();

const CARDS = cardMap([
  ...PRINTED.values(),
  hero("h1", "tactics", 10),
  hero("h2", "lore", 12),
  definePrinted({ code: "filler", name: "Filler", type: "event", sphere: "tactics", cost: 9 }),
  definePrinted({ code: "orc", name: "Orc", type: "enemy", threat: 1, engagementCost: 45, attack: 1, defense: 1, health: 3, encounterSet: "Wolves" }),
  definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 30 }),
]);
const CTX: ReduceContext = { cards: CARDS, effects: [] };

const send = (state: ScenarioState, intent: PlayerIntent): ScenarioState => expectOk(reduce(state, intent, CTX)).state;

// A dealt game of the scenario past its mulligan. `keep` false stops at the mulligan.
function dealt(players: 1 | 2, scenarioId = "fangs-in-the-dark", keep = true): ScenarioState {
  const setup = SET_ASIDE.map((code) => ({ verb: "SetAside" as const, code }));
  const seat = (heroCode: string) => ({ heroes: [heroCode], deck: Array.from({ length: 20 }, () => "filler") });
  let state = startScenario(
    { seatCount: players, seed: 7, threatModifier: 0, definition: { ...fixtureDefinition(["stage"]), id: scenarioId, setup }, seats: [seat("h1"), seat("h2")].slice(0, players), encounterDeck: Array.from({ length: 30 }, () => "orc"), questDeck: ["stage"] },
    CTX,
  );
  if (!keep) return state;
  while (state.window?.kind === "mulligan") state = send(state, { type: "Keep" });
  return state;
}

// The same game with the Bree-landers deck made, as the scenario's Setup does.
const table = (players: 1 | 2): ScenarioState => createBreeLandersDeck(dealt(players), CTX);

// Plays the plainest move until the game meets `done`.
function until(state: ScenarioState, done: (at: ScenarioState) => boolean): ScenarioState {
  let next = state;
  for (let guard = 0; guard < 80 && !done(next); guard += 1) {
    const kinds = new Set(legalIntents(next, CTX).map((intent) => intent.type));
    const move: PlayerIntent = kinds.has("DeclineEngage") ? { type: "DeclineEngage" } : kinds.has("DeclineTravel") ? { type: "DeclineTravel" } : { type: "Pass" };
    next = send(next, move);
  }
  if (!done(next)) throw new Error(`never met, stopped in ${next.mode}`);
  return next;
}

const codesIn = (state: ScenarioState, ids: readonly string[]): string[] => ids.map((id) => state.cards[id]?.code ?? "").sort();
const BOTH = [1, 2] as const;

describe.each(BOTH)("alep.bree-landers-deck with %i player(s)", (players) => {
  const ally = players;

  it("places Wolfsbane Jack and the objective in their own play area and shuffles the rest into a separate deck", () => {
    const state = table(players);
    expect(state.ally).toBe(ally);
    expect(codesIn(state, state.seats[ally]?.heroes ?? [])).toEqual([JACK]);
    expect(codesIn(state, state.seats[ally]?.play ?? [])).toEqual([OBJECTIVE]);
    expect(codesIn(state, pileOf(state, "breeLandersDeck"))).toEqual(DECK_CODES);
    expect(pileOf(state, "breeLandersDeck").map((id) => state.cards[id]?.code)).not.toEqual(DECK_CODES);
    expect(state.seats[ally]?.deck).toEqual([]);
    expect(state.setAside).toEqual([]);
    expect(createBreeLandersDeck(state, CTX)).toBe(state);
  });

  it("removes a card of the Bree-landers from the game when it leaves play", () => {
    const made = table(players);
    const [first, second] = pileOf(made, "breeLandersDeck").filter((id) => printedOf(CARDS, made.cards[id]?.code ?? "").health != null) as [string, string];
    const state = putBreeLanderIntoPlay(putBreeLanderIntoPlay(made, first), second);
    expect(destroyCard(state, first, CARDS, []).cards[first]?.zone).toBe("removed");
    expect(moveCard(state, second, { zone: "hand", seat: ally }).cards[second]?.zone).toBe("removed");
    expect(moveCard(state, second, { zone: "encounterDiscard" }).removed).toContain(second);
  });

  it("keeps Wolfsbane Jack, who is not of the deck, out of the removal: his leaving play can lose the game", () => {
    const made = table(players);
    const jack = byCode(made, JACK)[0]!;
    const state: ScenarioState = { ...made, modifiers: [...made.modifiers, { instanceId: jack, sourceId: jack, stat: "lossOnLeavingPlay", amount: 1, until: "whileSourceInPlay" }] };
    expect(loseWhenLeftPlay(state, destroyCard(state, jack, CARDS, []), CARDS).lost).toBe(true);
  });

  it("has no discard pile that refills an empty Bree-landers deck", () => {
    let state = table(players);
    for (const id of pileOf(state, "breeLandersDeck")) state = moveCard(putBreeLanderIntoPlay(state, id), id, { zone: "removed" });
    expect(pileOf(state, "breeLandersDeck")).toEqual([]);
    expect(until(state, (at) => at.round === 2).lost).toBe(false);
  });
});

describe.each(BOTH)("alep.bree-landers-player with %i player(s)", (players) => {
  const ally = players;
  const seats = players + 1;

  it("counts as an additional player with its own play area, last in turn order", () => {
    const state = table(players);
    expect(state.seatCount).toBe(seats);
    expect(state.seats).toHaveLength(seats);
    expect(humanSeats(state)).toBe(players);
    expect(livingSeats(state)).toEqual(players === 1 ? [0, 1] : [0, 1, 2]);
    if (players === 2) expect(livingSeats({ ...state, firstPlayer: 1 })).toEqual([1, 2, 0]);
  });

  it("adds an encounter card to the staging step", () => {
    const start = table(players);
    const staged = until(start, (at) => at.window?.kind === "travel");
    expect(start.encounterDeck.length - staged.encounterDeck.length).toBe(seats);
    expect(staged.staging).toHaveLength(seats);
  });

  it("is a player of an effect on each player, whose threat it does not raise itself", () => {
    const state = table(players);
    const after = doomed(state, 2, []);
    expect(after.seats[0].threat).toBe(state.seats[0].threat + 2);
    expect(after.seats[ally]?.threat).toBe(after.seats[0].threat);
  });

  it("cannot be or become the first player: the token passes to the next player", () => {
    const state = table(players);
    expect(takeFirstPlayer(state, ally).firstPlayer).toBe(0);
    if (players === 2) {
      expect(takeFirstPlayer({ ...state, firstPlayer: 1 }, ally).firstPlayer).toBe(0);
      expect(passFirstPlayer(state).firstPlayer).toBe(1);
      expect(passFirstPlayer({ ...state, firstPlayer: 1 }).firstPlayer).toBe(0);
    } else expect(passFirstPlayer(state).firstPlayer).toBe(0);
    // The refresh phase passes it over too.
    let at = state;
    const holders: number[] = [];
    for (let round = 1; round <= 3; round += 1) {
      const from = at.round;
      at = until(at, (next) => next.round === from + 1 && next.mode === "planning");
      holders.push(at.firstPlayer);
      expect(at.seats[ally]?.threat).toBe(at.seats[at.firstPlayer]?.threat);
    }
    expect(holders).not.toContain(ally);
    if (players === 2) expect(new Set(holders)).toEqual(new Set([0, 1]));
  });

  it("holds Wolfsbane Jack and the cards of its deck as player cards", () => {
    for (const code of [JACK, ...DECK_CODES]) expect(isPlayerCard(printedOf(CARDS, code))).toBe(true);
    expect(isPlayerCard(printedOf(CARDS, OBJECTIVE))).toBe(false);
    expect(isPlayerCard(printedOf(CARDS, "orc"))).toBe(false);
    expect(printedOf(CARDS, JACK).encounterSet).toBe(BREE_SET);
  });

  it("puts a card revealed from its deck into its play area, under its control", () => {
    const made = table(players);
    const top = pileOf(made, "breeLandersDeck")[0]!;
    const state = putBreeLanderIntoPlay(made, top);
    expect(state.cards[top]).toMatchObject({ zone: "play", controller: ally, face: "up", temporary: true });
    expect(state.cards[byCode(state, JACK)[0]!]?.temporary).toBeUndefined();
    expect(state.seats[ally]?.play).toContain(top);
    // A card seen: the table's Undo does not take it back.
    expect(showedHidden(made, state)).toBe(true);
  });

  it("has no hand and draws no card", () => {
    const state = table(players);
    expect(state.seats[ally]?.hand).toEqual([]);
    expect(drawMany(state, ally, 3, [], ruleCause("rr.setup"), CTX)).toEqual(state);
    const round = until(state, (at) => at.round === state.round + 1 && at.mode === "planning");
    expect(round.seats[ally]?.hand).toEqual([]);
    expect(round.seats[0].hand.length).toBeGreaterThan(state.seats[0].hand.length);
    const card = state.seats[0].hand[0]!;
    expect(moveCard(state, card, { zone: "hand", seat: ally })).toBe(state);
    // Its hero collects resources as any hero does.
    expect(round.seats[ally]?.heroes).toEqual(byCode(round, JACK));
    expect(round.cards[byCode(round, JACK)[0]!]?.resources).toBe(1);
  });

  it("takes no mulligan", () => {
    const state = dealt(players, "fangs-in-the-dark", false);
    expect(state.passed).toEqual([ally]);
    expect(state.seats[ally]?.hand).toEqual([]);
    let next = state;
    for (let at = 0; at < players; at += 1) {
      expect(next.window?.kind).toBe("mulligan");
      expect(next.activeSeat).toBe(at);
      next = send(next, { type: "Keep" });
    }
    expect(next.window?.kind).not.toBe("mulligan");
  });

  it("has the first player make its decisions, optional engagement included", () => {
    const made = table(players);
    const planning = until(made, (at) => at.window?.kind === "pass" && at.activeSeat === ally);
    expect(senderOf(planning)).toBe(planning.firstPlayer);
    expect(reduce(planning, { type: "Pass" }, CTX, { sender: ally }).ok).toBe(false);
    expect(reduce(planning, { type: "Pass" }, CTX, { sender: planning.firstPlayer }).ok).toBe(true);
    if (players === 2) expect(reduce(planning, { type: "Pass" }, CTX, { sender: 1 - planning.firstPlayer }).ok).toBe(false);
    const engaging = until(made, (at) => at.window?.kind === "optionalEngage" && at.activeSeat === ally);
    expect(senderOf(engaging)).toBe(engaging.firstPlayer);
    const engage: PlayerIntent = { type: "Engage", enemyId: engaging.staging[0]! };
    const engaged = expectOk(reduce(engaging, engage, CTX, { sender: engaging.firstPlayer })).state;
    expect(engaged.seats[ally]?.engaged.length).toBeGreaterThan(0);
  });

  it("has the first player's threat and elimination level", () => {
    const state = table(players);
    expect(state.seats[ally]?.threat).toBe(10);
    const raised = raiseThreat(state, 0, 5, [], ruleCause("rr.step-7-3"));
    expect(raised.seats[ally]?.threat).toBe(15);
    expect(seatThreat(raised, ally)).toBe(15);
    expect(lowerThreat(raised, 0, 4, [], ruleCause("rr.threat-threat-dial")).seats[ally]?.threat).toBe(11);
    const held = (stat: "eliminationReduction" | "threatConsidered", amount: number): ScenarioState => ({ ...raised, modifiers: [{ instanceId: "seat:0", sourceId: "table", stat, amount, until: "endOfRound" }] });
    expect(eliminationLevel(held("eliminationReduction", 5), ally)).toBe(45);
    expect(seatThreat(held("threatConsidered", 20), ally)).toBe(20);
    if (players === 2) {
      const passed = passFirstPlayer(raised);
      expect(passed.seats[ally]?.threat).toBe(passed.seats[1]?.threat);
    }
  });

  it("ignores an effect that would raise its threat", () => {
    const state = table(players);
    const steps: Parameters<typeof raiseThreat>[3] = [];
    expect(raiseThreat(state, ally, 9, steps, ruleCause("rr.doomed-x"))).toBe(state);
    expect(lowerThreat(state, ally, 9, steps, ruleCause("rr.threat-threat-dial"))).toBe(state);
    expect(steps).toEqual([]);
    expect(raiseEliminates(state, ally, 99)).toBe(false);
  });

  it("is never eliminated, and the game is lost when the last player is", () => {
    const state = table(players);
    expect(eliminateSeat(state, ally, [])).toBe(state);
    const next = eliminateEmpties(raiseThreat(state, 0, 40, [], ruleCause("rr.step-7-3")), []);
    expect(next.seats[0].eliminated).toBe(true);
    expect(next.seats[ally]?.eliminated).toBe(false);
    if (players === 1) {
      expect(next).toMatchObject({ lost: true, lossReason: NO_SEATS_REMAIN });
      return;
    }
    expect(next.lost).toBe(false);
    // Played on to the refresh phase's raise: the token passes, and the dial follows the new first player.
    const planning = until(state, (at) => at.window?.kind === "pass");
    const dying = until(raiseThreat(planning, 0, 39, [], ruleCause("rr.step-7-3")), (at) => at.seats[0].eliminated);
    expect(dying.seats[0].eliminated).toBe(true);
    expect(dying.firstPlayer).toBe(1);
    expect(dying.seats[ally]?.threat).toBe(dying.seats[1].threat);
    expect(dying.lost).toBe(false);
    expect(eliminateSeat(dying, 1, [])).toMatchObject({ lost: true, lossReason: NO_SEATS_REMAIN });
  });

  it("is a state the engine can play, for the game's own player count", () => {
    const state = table(players);
    expect(checkState(state, CTX, { seatCount: players })).toEqual([]);
    expect(checkState(state, CTX, { seatCount: players === 1 ? 2 : 1 })).not.toEqual([]);
  });
});

describe("a game of another scenario", () => {
  it.each(BOTH)("keeps two seats and no key of the Bree-landers (%i player(s))", (players) => {
    const state = dealt(players, "fixture");
    expect(state.seatCount).toBe(players);
    expect(state.seats).toHaveLength(2);
    expect("ally" in state).toBe(false);
    expect(createBreeLandersDeck(state, CTX)).toBe(state);
    expect(spawn(state, "filler", { zone: "hand", seat: 0 }).state.seats[0].hand.length).toBe(state.seats[0].hand.length + 1);
  });
});
