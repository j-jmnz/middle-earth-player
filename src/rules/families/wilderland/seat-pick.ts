// Rules: (data/rules/entries.json) none; ledger lines 12191:A:1, 50818:A:2, 04106:A:1. The pick filter the wilderland family adds to a pick of players. A module of its own (it imports no rules code) so the core's pick can read it without a cycle.
import type { PickSpec } from "../../../catalog/boundary.ts";

import type { ReduceContext } from "../../interpret/interpret.ts";
import { heldAmount, livingSeats, type ScenarioState } from "../../core/state.ts";
import { uniqueEnemiesEngaged } from "./engage.ts";

/** `engagedWithUnique` on a player pick: only a player with a unique enemy engaged with them (12191:A:1). Any other player pick keeps every seat. */
export function seatPickMatches(state: ScenarioState, seat: number, spec: PickSpec, ctx: ReduceContext, picked: readonly string[] = []): boolean {
  // `notControllerOfPicked`: not the player who controls the card the effect picked last (302050:A:2, eorl).
  if (spec.notControllerOfPicked === true) {
    const card = [...picked].reverse().find((value) => !value.startsWith("seat:"));
    if (card != null && state.cards[card]?.controller === seat) return false;
  }
  // `highestThreat`: the players with the highest threat among the living ones (10041:A:1); the chooser decides among those tied.
  if (spec.highestThreat) {
    const living = livingSeats(state);
    if (state.seats[seat]?.threat !== Math.max(...living.map((index) => state.seats[index]?.threat ?? 0))) return false;
  }
  // `canSpendResources`: the heroes the player controls hold that many resources between them (50818:A:2).
  if (spec.canSpendResources != null) {
    const held = (state.seats[seat]?.heroes ?? []).reduce((sum, id) => sum + (state.cards[id]?.resources ?? 0), 0);
    if (held < spec.canSpendResources) return false;
  }
  // `deckHasCards`: the player's deck holds a card (04106:A:1).
  if (spec.deckHasCards === true && (state.seats[seat]?.deck.length ?? 0) === 0) return false;
  // `unconscious: false` on a player pick: the player controls a hero that is not unconscious (the poison Travel cost of 905804:A:2 needs a hero that can take poison).
  if (spec.unconscious === false && !(state.seats[seat]?.heroes ?? []).some((id) => state.cards[id]?.unconscious !== true)) return false;
  // `hasAttachment` with `names` on a player pick: the player controls a hero that has an attachment with one of those titles (the hero with Alcaron's Scroll, 901902:A:2).
  if (spec.hasAttachment?.names != null) {
    const names = spec.hasAttachment.names;
    const holds = (state.seats[seat]?.heroes ?? []).some((id) => (state.cards[id]?.attachments ?? []).some((attached) => names.includes(ctx.cards.get(state.cards[attached]?.code ?? "")?.name ?? "")));
    if (!holds) return false;
  }
  // `tokenTarget`: a player who does not hold the first player token and has not been chosen by a Rowan before (305144:A:3).
  if (spec.tokenTarget === true && (state.firstPlayer === seat || heldAmount(state, `seat:${seat}`, "tokenChosen") > 0)) return false;
  // `hasShadow` on a player pick: an enemy engaged with the player holds a shadow card (506064:A:2).
  if (spec.type === "player" && spec.hasShadow === true && !(state.seats[seat]?.engaged ?? []).some((id) => state.cards[id]?.shadowId != null)) return false;
  if (!spec.engagedWithUnique) return true;
  return uniqueEnemiesEngaged(state, seat, ctx.cards).length > 0;
}
