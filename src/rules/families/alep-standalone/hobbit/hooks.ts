// Rules: alep.the-hobbit-boons-area, alep.the-hobbit-letter-b (data/rules/entries.json); ledger lines 503007:A:1, 503025:A:1. The hooks of The Hobbit the family manifest (../index.ts) calls: who triggers the boons. Each stops at a card of the boons area, so a game of another scenario never reads past it.
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";

const BILBO = "503007";

/** Why a seat may not use an Action or a Response of a boon (503007:A:1): only the first player, who controls Bilbo Baggins, triggers the cards of the boons area, and only once he is in play. Null for any other card. */
export function boonTriggerBar(state: ScenarioState, sourceId: string, seat: number): string | null {
  if (state.cards[sourceId]?.zone !== "boonsArea") return null;
  if (seat !== state.firstPlayer) return "Only the first player triggers the boons";
  const bilbo = Object.values(state.cards).find((card) => card.code === BILBO && inPlay(card.zone));
  return bilbo == null ? "Bilbo Baggins is not in play" : null;
}
