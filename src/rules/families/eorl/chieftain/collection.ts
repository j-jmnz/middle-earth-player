// Rules: rr.search, rr.attachment-cards, rr.printed, rr.unique-cards (data/rules/entries.json); ledger line 306183:A:2.
// "Search your collection for a Title attachment with a printed cost of 1 and attach it to Aragorn." (docs/brief.md, Blood in the Isen player card readings). The app tracks no collection (docs/brief.md): "your collection" is every deck-legal player attachment of the card table
// with the Trait and the printed cost, the Titles the deck holds copies of included (ALeP FAQ 3.332: cards you could normally include in a deck; no boon, treasure or encounter card), that is not unique and in play already, and that the source hero may take (rr.attachment-cards: eligibility is checked).
import type { Instruction } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { uniqueBlocked } from "../../../core/keywords.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { attachmentHostIds } from "../../../player/attach.ts";
import { putAttachmentIntoPlay } from "../../attachments/play.ts";
import type { Focus } from "../../index.ts";
import { choose } from "../../misc/collection.ts";

type FromCollection = Extract<Instruction, { verb: "AttachFromCollection" }>;

// The attachment codes of the card table that fit the search for the hero, in code order.
function fitting(state: ScenarioState, seat: number, heroId: string, instruction: FromCollection, ctx: ReduceContext): string[] {
  return [...ctx.cards.values()]
    .filter(
      (printed) =>
        printed.type === "attachment" &&
        (instruction.cost === undefined || printed.cost === instruction.cost) &&
        (instruction.trait === undefined || printed.traits.includes(instruction.trait)) &&
        (instruction.name === undefined || printed.name === instruction.name) &&
        printed.sphere != null &&
        !uniqueBlocked(state, printed, ctx.cards) &&
        attachmentHostIds(state, seat, printed.code, ctx, { byEffect: true, anySeat: true }).includes(heroId),
    )
    .map((printed) => printed.code)
    .sort();
}

/** AttachFromCollection: the actor chooses the attachment (one that fits is taken without asking) and it enters play on the source hero; nothing when none fits. */
export function attachFromCollection(state: ScenarioState, instruction: FromCollection, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = focus.seat;
  const heroId = focus.sourceId;
  if (!heroId || !state.cards[heroId] || !state.seats[seat] || state.seats[seat]?.eliminated) return state;
  const picked = choose(state, fitting(state, seat, heroId, instruction, ctx), instruction, focus);
  if (picked.asked || !picked.chosen) return picked.state;
  const owned = updateCard(picked.state, picked.chosen, { owner: seat });
  return putAttachmentIntoPlay(owned, { verb: "PutIntoPlay", card: "picked", host: { type: "hero", control: "any", isSource: true } }, picked.chosen, focus, ctx, steps);
}
