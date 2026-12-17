// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds (data/rules/entries.json); ledger lines 302052:A:1 to 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds).
// What a steed is: a count the table keeps for each holder as one modifier of the stat `steeds` (instanceId the holder, sourceId Wild Steeds, which is in play from the Setup to the end), rewritten by the helpers below as `noteMountHolders` rewrites `mountHeldBy`. A steed is no resource
// (alep.steeds), so no effect that reads resources touches it. The stat is an engine mark (core/lasting.ts), so a holder that leaves play keeps it until the settle sweep (steeds-sweep.ts) has moved it. Every function here stops at its first check in a game that deals neither Wild Steeds
// nor Captured Steeds.
import type { PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, inPlay } from "../../core/state.ts";
import { compareIds } from "../../core/compare.ts";

export const WILD_STEEDS = "302052";
export const CAPTURED_STEEDS = "302053";

/** The card in play with this code (Wild Steeds, Captured Steeds); null when none is. */
export function steedsCard(state: ScenarioState, code: string): string | null {
  for (const card of Object.values(state.cards)) if (card.code === code && inPlay(card.zone)) return card.id;
  return null;
}

/** The steeds the card holds. */
export const steedsOn = (state: ScenarioState, id: string): number => heldAmount(state, id, "steeds");

/** The card holds `amount` steeds now (its one `steeds` modifier is replaced; none is no modifier). */
export function setSteeds(state: ScenarioState, id: string, amount: number): ScenarioState {
  if (!state.cards[id]) return state;
  const others = state.modifiers.filter((modifier) => !(modifier.instanceId === id && modifier.stat === "steeds"));
  if (amount <= 0) return others.length === state.modifiers.length ? state : { ...state, modifiers: others };
  return { ...state, modifiers: [...others, { instanceId: id, sourceId: steedsCard(state, WILD_STEEDS) ?? id, stat: "steeds", amount, until: "whileSourceInPlay" }] };
}

/** Up to `amount` steeds move from one card to another: as many as the first holds, none when it holds none (alep.steeds: no failure). */
export function moveSteeds(state: ScenarioState, from: string, to: string, amount: number): ScenarioState {
  const moved = Math.min(steedsOn(state, from), amount);
  if (moved <= 0 || from === to || !state.cards[to]) return state;
  return setSteeds(setSteeds(state, from, steedsOn(state, from) - moved), to, steedsOn(state, to) + moved);
}

/** A note of the sweep on a card, kept while it is in play (a card that leaves play loses it, core/lasting.ts). */
export function noteCard(state: ScenarioState, id: string, stat: "steedsPlaced" | "steedTaken" | "steedDue"): ScenarioState {
  if (!state.cards[id] || flagged(state, id, stat)) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat, amount: 1, until: "whileSourceInPlay" }] };
}

/** The note `stat` is taken off the card. */
export function clearNote(state: ScenarioState, id: string, stat: "steedTaken" | "steedDue"): ScenarioState {
  const kept = state.modifiers.filter((modifier) => !(modifier.instanceId === id && modifier.stat === stat));
  return kept.length === state.modifiers.length ? state : { ...state, modifiers: kept };
}

/** A steed a card receives from a move: it is the enemy's own, so the sweep gives it no other, and it is owed none now. */
export function received(state: ScenarioState, id: string): ScenarioState {
  return clearNote(noteCard(state, id, "steedTaken"), id, "steedDue");
}

/** The enemies in play, staged or engaged, the oldest first. */
export function enemiesInPlay(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>, stagingOnly = false): string[] {
  return Object.values(state.cards)
    .filter((card) => (card.zone === "staging" || (!stagingOnly && card.zone === "engaged")) && cards.get(card.code)?.type === "enemy")
    .sort((left, right) => left.enteredPlay - right.enteredPlay || compareIds(left.id, right.id))
    .map((card) => card.id);
}

/**
 * The one shared call of core/destroy.ts: a location explored or an enemy defeated (destroyed by damage) sends its steeds to Wild Steeds as it leaves, while it still holds them (alep.steeds: "when"). Any other way to leave play is the settle sweep's (to Captured Steeds). The same
 * object comes back at the first check in a game whose table holds neither `capturesLeavers` nor `capturesLocations` (the two constants of Captured Steeds).
 */
export function steedsToWild(state: ScenarioState, id: string, explored: boolean, byDamage: boolean): ScenarioState {
  if (!(explored || byDamage) || !flagged(state, "table", explored ? "capturesLocations" : "capturesLeavers")) return state;
  const held = steedsOn(state, id);
  const wild = held > 0 ? steedsCard(state, WILD_STEEDS) : null;
  return wild == null ? state : moveSteeds(state, id, wild, held);
}
