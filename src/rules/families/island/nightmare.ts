// Rules: dcce.island-map, dcce.exploration, dcce.uncharted, rr.play-and-put-into-play, rr.cannot (data/rules/entries.json); ledger lines 905101:A:3, 905103:A:1, 905107:A:2, 905108:A:1. What the Temple of the Deceived Nightmare deck adds to the Island Map:
// the swap of the active location with a neighbor, the number of locations to the left, the bar on playing a second card in a round, and the announcement that a location was explored.
import type { Instruction } from "../../../catalog/boundary.ts";

import { askTarget } from "../../windows/choices.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { PlayHow } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { effectData } from "../encounter/moves.ts";
import { cardAt, cellOf, colsOf, islandOf, leftOf } from "./map.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** The locations the active location may be switched with: the card above, below and to the left of it on the map. */
function switchable(state: ScenarioState): string[] {
  const island = islandOf(state);
  const active = state.activeLocation;
  const cell = island && active ? cellOf(island, active) : null;
  if (!island || !cell) return [];
  return [cardAt(island, cell.row - 1, cell.col), cardAt(island, cell.row + 1, cell.col), cardAt(island, cell.row, cell.col - 1)].filter((id): id is string => id != null);
}

/** SwitchActiveLocation: the active location and the card the first player chooses (above, below or to its left) swap their places on the map. The active location stays the same card, so the marker goes with it. */
export function switchActiveLocation(state: ScenarioState, instruction: Verb<"SwitchActiveLocation">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const island = islandOf(state);
  const active = state.activeLocation;
  const options = switchable(state);
  if (!island || !active || options.length === 0 || !state.uncharted) return state;
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) {
    if (!effectData(state)) return { ...state, failure: "Switching the active location needs a choice, and no effect is asking" };
    return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  }
  const cells = island.cells.map((id) => (id === active ? chosen : id === chosen ? active : id));
  return { ...state, uncharted: { ...state.uncharted, island: { ...island, cells } } };
}

/** The `islandLeftCount` amount: the locations to the left of the active location in its row, the active location not counted (0 with no map or no active location). */
export function leftCount(state: ScenarioState): number {
  const island = islandOf(state);
  const active = state.activeLocation;
  return island && active ? leftOf(island, active).length : 0;
}

/** The play bar of `onePlayEachRound`: while a card in play holds the flag on the table, a second card is not played in the round, whoever plays it and in any phase; a card put into play is not played. */
export function playBarred(state: ScenarioState, how: PlayHow): boolean {
  if (how.putting === true || state.modifiers.length === 0 || heldAmount(state, "table", "onePlayEachRound") <= 0) return false;
  return (state.played ?? []).some((entry) => entry.round === state.round);
}

/** Why the play is barred. */
export const PLAY_BAR_REASON = "The players cannot play more than 1 card each round";

/** "After the active location is explored" (905101:A:3): the location the players travel away from is announced as explored to the cards that hear it. Only a game with an Island Map announces it. */
export function announceExplored(state: ScenarioState, id: string): ScenarioState {
  return queueEvent(state, { trigger: "islandExplored", seat: null, cardId: id, subject: id });
}

/** The columns of the map, for the table's readout (a map of six columns holds the Edge of the Temple locations). */
export function mapColumns(state: ScenarioState): number {
  const island = islandOf(state);
  return island ? colsOf(island) : 0;
}
