// Rules: mec108.orc-deck, rr.setup (data/rules/entries.json); ledger line 903811:A:2.
import type { Instruction } from "../../../catalog/boundary.ts";

import { NAMED_PILES, pileDealt, shufflePile } from "../../core/piles.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";

// ShuffleEachIntoPile: every copy of the codes in the encounter deck or set aside joins the pile's deck facedown, and the deck is shuffled once ("Shuffle each copy of Captive Villager and Rearguard Ambusher into the Orc deck", 903811:A:2). The Nightmare setup card's Setup resolves before the quest card's, which
// shuffles the deck again; the scenario deals the Orc deck first, so the deck is there to take them. A game that did not deal the deck leaves the copies where they are.
export function shuffleEachIntoPile(state: ScenarioState, instruction: Extract<Instruction, { verb: "ShuffleEachIntoPile" }>): ScenarioState {
  const zone = NAMED_PILES[instruction.pile].deck;
  if (!pileDealt(state, zone)) return state;
  let next = state;
  for (const id of [...state.encounterDeck, ...state.setAside]) {
    if (!instruction.codes.includes(state.cards[id]?.code ?? "")) continue;
    next = updateCard(moveCard(next, id, { zone }), id, { face: "down", controller: null });
  }
  return shufflePile(next, zone);
}
