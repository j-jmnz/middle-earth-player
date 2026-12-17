// Rules: hob.sack-x, rr.in-play-and-out-of-play, faq.victory-display (data/rules/entries.json); ledger line 131025:B:1. "Remove all Troll enemies and Sack cards from the game": every card in play with one of the traits leaves the game.
// The line names no out-of-play area, so it reaches only cards in play (rr.in-play-and-out-of-play): a Troll defeated into the victory display stays there and keeps its victory points.
// `everywhere` reaches every card not yet removed, out of play too (301037:A:1, The Aldburg Plot's researched reading).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import { inPlay, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { isClue } from "../eorl/clues.ts";

const reached = (zone: ScenarioState["cards"][string]["zone"], everywhere: boolean): boolean => (everywhere ? zone !== "removed" : inPlay(zone));

export function removeTraitFromGame(state: ScenarioState, instruction: Extract<Instruction, { verb: "RemoveTraitFromGame" }>, ctx: ReduceContext): ScenarioState {
  const ids = Object.values(state.cards)
    .filter((card) => reached(card.zone, instruction.everywhere === true) && !isClue(state, card.id) && printedOf(ctx.cards, card.code).traits.some((trait) => instruction.traits.includes(trait)))
    .map((card) => card.id);
  return ids.reduce((next, id) => (next.cards[id] && reached(next.cards[id].zone, instruction.everywhere === true) ? moveCard(next, id, { zone: "removed" }) : next), state);
}
