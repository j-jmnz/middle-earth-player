// Rules: rr.running-out-of-cards, rr.player-elimination, rr.quest-advancement (data/rules/entries.json); ledger lines 22106:B:2, 22107:B:2, 22092:A:3, 22099:A:2, 22101:A:1, 22101:A:2 (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Table).
//
// The numbers Under the Ash Mountains keeps in view: the deck clock (the Discard dial says X, the cards the end of the round takes from every deck, and warns whose deck it empties; each seat's mark counts its deck), the resources on The Tunnels of Torech Gorgor against the 3 that let progress in,
// the progress placed on the main quest against the 5 Torech Gorgor Patrol allows, and the cards lying under Hideous Deeps. The engine decided each number (`seats[].deck`, `questCardsInPlay`, `resources`, `questProgressCap`, `cardsUnder`); nothing here changes one. Empty in any other scenario. Pure, so a test reads it.
import { cardsUnder } from "../../../rules/core/zones.ts";
import { livingSeats } from "../../../rules/core/state.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { questCardsInPlay } from "../../../rules/families/angmar/quest.ts";
import { capMainOnly } from "../../../rules/families/caves/progress.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { cardsOf, type TableDial } from "../dials.ts";
import type { HandMark } from "../isengard.ts";
import { roundCapDial } from "../round-cap.ts";
import { deckDialWords, deckLine, deckMarkCaption, deckMarkLabel, deckMarkWords, deckWarnWords, deepsLine, deepsWords, patrolCapName, patrolCapWords, patrolLimitWords, tunnelsLimitWords, tunnelsWords } from "./ash-mountains-words.ts";

const SCENARIO = "under-the-ash-mountains";
const STAGE_ONE = "22106";
const STAGE_TWO = "22107";
const TUNNELS = "22092";
const PATROL = "22099";
const DEEPS = "22101";
/** The resources that let progress be placed on The Tunnels of Torech Gorgor. */
const TUNNELS_AT = 3;

const inStaging = (zone: string): boolean => zone === "staging" || zone === "engaged";

/** The end-of-round discard is on while the quest stage is 22106 or 22107 (its side B line). */
function discardOn(game: ScenarioState): boolean {
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  return stage?.face === "B" && (stage.code === STAGE_ONE || stage.code === STAGE_TWO);
}

/** X: 1 more than the quest cards in play (the engine's own count). */
const xOf = (game: ScenarioState, ctx: ReduceContext): number => questCardsInPlay(game, 0, ctx) + 1;

const deckOf = (game: ScenarioState, seat: number): number => game.seats[seat]?.deck.length ?? 0;

/** The cards of each owner under every Hideous Deeps in play (a seat, then its count; Normal deals 2 copies), and the first copy that holds a card, else the first copy. */
function underDeeps(game: ScenarioState): { deeps: string; held: ReadonlyMap<number, number>; total: number } | null {
  const copies = cardsOf(game, DEEPS);
  const first = copies[0];
  if (!first) return null;
  const held = new Map<number, number>();
  for (const deeps of copies) {
    for (const id of cardsUnder(game, deeps.id)) {
      const card = game.cards[id];
      if (card?.owner != null && card.stackedAt != null) held.set(card.owner, (held.get(card.owner) ?? 0) + 1);
    }
  }
  const holding = copies.find((deeps) => cardsUnder(game, deeps.id).some((id) => game.cards[id]?.owner != null)) ?? first;
  return { deeps: holding.id, held, total: [...held.values()].reduce((sum, count) => sum + count, 0) };
}

/** The deck clock as the table reads it: X, the living seats, the seats the end of this round empties (`critical`) and those a deck of 2X cards or fewer lasts 2 rounds at most (`near`), one line for each deck. */
function deckClock(game: ScenarioState, ctx: ReduceContext) {
  const x = xOf(game, ctx);
  const seats = livingSeats(game);
  const critical = seats.filter((seat) => deckOf(game, seat) <= x);
  const near = seats.filter((seat) => deckOf(game, seat) > x && deckOf(game, seat) <= 2 * x);
  return { x, seats, critical, near, lines: seats.map((seat) => deckLine(game.seatCount, seat, deckOf(game, seat))) };
}

/** The warning of the clock for these seats, or none: critical first, then near. */
function clockWarn(game: ScenarioState, clock: ReturnType<typeof deckClock>) {
  if (clock.critical.length > 0) return { level: "critical" as const, words: deckWarnWords(game.seatCount, clock.seats.length, clock.critical) };
  return clock.near.length > 0 ? { level: "near" as const, words: deckWarnWords(game.seatCount, clock.seats.length, clock.near, true) } : null;
}

/** What the preview of the quest card says of the deck clock (its note, headed "End of the round"): the Discard dial's words and its warning. Null for any other card, on a stage with no discard and in any other scenario. */
export function deckClockNote(game: ScenarioState, ctx: ReduceContext, cardId: string): string | null {
  if (game.scenarioId !== SCENARIO || !discardOn(game) || cardId !== game.questStage) return null;
  const clock = deckClock(game, ctx);
  const warn = clockWarn(game, clock);
  return `${deckDialWords(clock.x, clock.lines, game.seatCount <= 1)}${warn ? ` ${warn.words}.` : ""}`;
}

/** The dials the table holds now, most important first: Discard (the deck clock), Tunnels (the gate of the side quest), Cap (the Patrol's limit on the main quest) and Deeps (the cards under Hideous Deeps). None in any other scenario. */
export function ashMountainsDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const dials: TableDial[] = [];
  if (discardOn(game) && game.questStage) {
    const clock = deckClock(game, ctx);
    const warn = clockWarn(game, clock);
    dials.push({ id: "discard", testID: "ash-discard", label: "Discard", name: "Cards each deck discards at the end of the round:", value: clock.x, ...(warn ? { warn } : {}), cardId: game.questStage, note: deckDialWords(clock.x, clock.lines, game.seatCount <= 1) });
  }
  const tunnels = cardsOf(game, TUNNELS)[0];
  if (tunnels) dials.push({ id: "tunnels", testID: "ash-tunnels", label: "Tunnels", name: `Resources on ${nameOf(TUNNELS)}:`, value: tunnels.resources, limit: TUNNELS_AT, goal: true, limitWords: tunnelsLimitWords(), cardId: tunnels.id, note: tunnelsWords(tunnels.resources) });
  const patrol = cardsOf(game, PATROL).some((card) => inStaging(card.zone));
  const main = game.questStage ? game.cards[game.questStage] : undefined;
  if (patrol && main && capMainOnly(game)) {
    const cap = roundCapDial(game, main, nameOf(main.code), "ash-cap", (placed, limit) => patrolCapWords(placed, limit));
    if (cap) dials.push({ ...cap, name: patrolCapName(cap.limit ?? 0), limitWords: patrolLimitWords(cap.limit ?? 0) });
  }
  const deeps = underDeeps(game);
  if (deeps) {
    const lines = [...deeps.held].map(([seat, count]) => deepsLine(game.seatCount, seat, count));
    dials.push({ id: "deeps", testID: "ash-deeps", label: "Deeps", name: `Cards under ${nameOf(DEEPS)}:`, value: deeps.total, cardId: deeps.deeps, note: deepsWords(deeps.total, lines) });
  }
  return dials;
}

/** Each living seat's mark while the end-of-round discard is on: the cards left in its deck with the noun ("P1 · Deck 31"), a critical caption with a "!" when the next end of the round empties it. The warning is spoken in the mark's note and never paints the threat disc (`quiet`). None otherwise and in any other scenario. */
export function ashMountainsHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO || !discardOn(game)) return [];
  const clock = deckClock(game, ctx);
  const deeps = underDeeps(game);
  return clock.seats.map((seat) => {
    const left = deckOf(game, seat);
    const empties = clock.critical.includes(seat);
    const warn = clockWarn(game, { ...clock, critical: empties ? [seat] : [], near: !empties && clock.near.includes(seat) ? [seat] : [] });
    return { seat, label: deckMarkLabel(game.seatCount > 1 ? seat : null, left), short: deckMarkCaption(left, empties), quiet: true as const, ...(empties ? { captionDanger: true as const } : {}), ...(warn ? { warn } : {}), note: deckMarkWords(game.seatCount, seat, left, clock.x, deeps?.held.get(seat) ?? 0) };
  });
}
