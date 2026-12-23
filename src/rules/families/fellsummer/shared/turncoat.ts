// Rules: alep.turncoat-characters, alep.faq-turncoat-objective-allies, alep.faq-turncoat-eliminated-owner (data/rules/entries.json). A printed character that gained turncoat (TurnCharacter; alep-standalone/mirror/ring.ts turnCard) loses it again.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { fallenBase, isTurnedCode, printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** LoseTurncoat: the character's own card again, its tokens gone, in the play area of its owner (the first player for an objective-ally) with its attachments; an eliminated owner's discard pile. */
export function loseTurncoat(state: ScenarioState, instruction: InstructionOf<"LoseTurncoat">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = refCard(state, instruction.of, frameScope(state, focus.seat, focus.sourceId));
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || !isTurnedCode(card.code)) return state;
  const code = fallenBase(card.code);
  const printed = printedOf(ctx.cards, code);
  const owner = card.owner ?? card.controller ?? state.firstPlayer;
  const objective = printed.type === "objective";
  const seat = objective ? state.firstPlayer : owner;
  const restored = updateCard(state, id, { code, owner: objective || owner === seat ? undefined : owner, temporary: undefined, damage: 0, progress: 0, resources: 0, committed: false });
  if (!objective && state.seats[owner]?.eliminated) return moveCard(restored, id, { zone: "discard", seat: owner });
  const home = moveCard(restored, id, { zone: printed.type === "hero" ? "heroes" : "play", seat });
  return (card.attachments ?? []).reduce((next, attached) => (next.cards[attached] ? updateCard(next, attached, { controller: seat, owner: (next.cards[attached]?.owner ?? seat) === seat ? undefined : next.cards[attached]?.owner }) : next), home);
}
