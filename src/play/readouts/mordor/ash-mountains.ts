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
import { deckDialWords, deckLine, deckMarkLabel, deckMarkWords, deckWarnWords, deepsWords, patrolCapWords, tunnelsLimitWords, tunnelsWords } from "./ash-mountains-words.ts";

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

/** The cards of each owner under Hideous Deeps (a seat, then its count). */
function underDeeps(game: ScenarioState): { deeps: string; held: ReadonlyMap<number, number>; total: number } | null {
  const deeps = cardsOf(game, DEEPS)[0];
  if (!deeps) return null;
  const held = new Map<number, number>();
  for (const id of cardsUnder(game, deeps.id)) {
    const card = game.cards[id];
    if (card?.owner != null && card.stackedAt != null) held.set(card.owner, (held.get(card.owner) ?? 0) + 1);
  }
  return { deeps: deeps.id, held, total: [...held.values()].reduce((sum, count) => sum + count, 0) };
}

/** The dials the table holds now, most important first: Discard (the deck clock), Tunnels (the gate of the side quest), Cap (the Patrol's limit on the main quest) and Deeps (the cards under Hideous Deeps). None in any other scenario. */
export function ashMountainsDials(game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): readonly TableDial[] {
  if (game.scenarioId !== SCENARIO) return [];
  const dials: TableDial[] = [];
  const seats = livingSeats(game);
  if (discardOn(game) && game.questStage) {
    const x = xOf(game, ctx);
    const empties = seats.filter((seat) => deckOf(game, seat) <= x);
    const lines = seats.map((seat) => deckLine(game.seatCount, seat, deckOf(game, seat)));
    dials.push({ id: "discard", testID: "ash-discard", label: "Discard", name: "Cards each deck discards at the end of the round:", value: x, ...(empties.length > 0 ? { warn: { level: "critical" as const, words: deckWarnWords(game.seatCount, empties) } } : {}), cardId: game.questStage, note: deckDialWords(x, lines) });
  }
  const tunnels = cardsOf(game, TUNNELS)[0];
  if (tunnels) dials.push({ id: "tunnels", testID: "ash-tunnels", label: "Tunnels", name: `Resources on ${nameOf(TUNNELS)}:`, value: tunnels.resources, limit: TUNNELS_AT, goal: true, limitWords: tunnelsLimitWords(), cardId: tunnels.id, note: tunnelsWords(tunnels.resources) });
  const patrol = cardsOf(game, PATROL).some((card) => inStaging(card.zone));
  const main = game.questStage ? game.cards[game.questStage] : undefined;
  if (patrol && main && capMainOnly(game)) {
    const cap = roundCapDial(game, main, nameOf(main.code), "ash-cap", (placed, limit) => patrolCapWords(placed, limit));
    if (cap) dials.push({ ...cap, name: `Progress placed on the main quest this round, no more than ${cap.limit}:`, limitWords: `No more than ${cap.limit} progress on the main quest each round` });
  }
  const deeps = underDeeps(game);
  if (deeps) {
    const lines = [...deeps.held].map(([seat, count]) => `${count} of ${game.seatCount > 1 ? `Player ${seat + 1}'s` : "your"} deck.`);
    dials.push({ id: "deeps", testID: "ash-deeps", label: "Deeps", name: `Cards under ${nameOf(DEEPS)}:`, value: deeps.total, cardId: deeps.deeps, note: deepsWords(deeps.total, lines) });
  }
  return dials;
}

/** Each living seat's mark while the end-of-round discard is on: the cards left in its deck, critical when the next end of the round empties it. None otherwise and in any other scenario. */
export function ashMountainsHands(game: ScenarioState, ctx: ReduceContext): readonly HandMark[] {
  if (game.scenarioId !== SCENARIO || !discardOn(game)) return [];
  const x = xOf(game, ctx);
  const deeps = underDeeps(game);
  return livingSeats(game).map((seat) => {
    const left = deckOf(game, seat);
    const note = deckMarkWords(game.seatCount, seat, left, x, deeps?.held.get(seat) ?? 0);
    return { seat, label: deckMarkLabel(game.seatCount > 1 ? seat : null, left), ...(left <= x ? { warn: { level: "critical" as const, words: deckWarnWords(game.seatCount, [seat]) } } : {}), note };
  });
}
