// Rules: rr.search, rr.attachment-cards, rr.in-play-and-out-of-play (data/rules/entries.json); ledger line 303099:A:1.
// "The first player searches the encounter deck, encounter discard pile, and victory display for a copy of Unnatural Cold and attaches it to the main quest": the first copy of the title in the three places (in that order) is attached to the main quest card faceup.
// It is attached, not revealed: no When Revealed, no surge. The caller shuffles the encounter deck afterward.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";

export function attachFoundToQuest(state: ScenarioState, instruction: InstructionOf<"AttachFoundToQuest">, _focus: Focus, ctx: ReduceContext): ScenarioState {
  const quest = state.questStage;
  if (!quest || !state.cards[quest]) return state;
  const found = [...state.encounterDeck, ...state.encounterDiscard, ...state.victory].find((id) => {
    const card = state.cards[id];
    return card != null && printedOf(ctx.cards, card.code).name === instruction.title;
  });
  if (!found) return state;
  return updateCard(attachTo(moveCard(state, found, { zone: "attached" }), found, quest), found, { face: "up", controller: null });
}
