// Rules: rr.cancel, faq.cancel-encounter-card, faq.cancel-encounter-effect (data/rules/entries.json); ledger lines 903815:A:2, 903924:A:1.
import type { Effect } from "../../../catalog/boundary.ts";

import { gameReads } from "../../core/game-reads.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { GameEvent } from "../../windows/frame-types.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

// The encounter card a cancel Response in this window would cancel: the card just revealed (`encounterRevealed`, the whole card), the card whose When Revealed effects wait (`whenRevealedPending`), or the shadow card of the attack in progress (`shadowPending`).
function canceledCard(state: ScenarioState, event: GameEvent): string | undefined {
  if (event.trigger === "encounterRevealed" || event.trigger === "whenRevealedPending") return event.subject ?? event.cardId;
  if (event.trigger !== "shadowPending") return undefined;
  const attack = state.pendingAttack;
  return attack?.extraOffered ?? state.cards[attack?.enemyId ?? ""]?.shadowId ?? undefined;
}

// Whether a Response that cancels (CancelEffect) is barred in this window by an Uncancelable marker of a card in play: the marker names the part it bars (the card, its When Revealed effects, its Shadow effect) and, with a trait, the cards it bars (903815:A:2, 903924:A:1). Only a game that has such a card looks.
export function traitUncancelable(state: ScenarioState, event: GameEvent, effect: Effect, ctx: ReduceContext): boolean {
  if (!effect.instructions.some((instruction) => instruction.verb === "CancelEffect") || !gameReads(state, ctx, '"Uncancelable"')) return false;
  const id = canceledCard(state, event);
  if (!id || !state.cards[id]) return false;
  return constantInstructions(state, ctx).some(({ instruction }) => {
    if (instruction.verb !== "Uncancelable") return false;
    const part = event.trigger === "encounterRevealed" ? instruction.card : event.trigger === "whenRevealedPending" ? instruction.whenRevealed : instruction.shadow;
    return part === true && (instruction.trait == null || hasTrait(state, id, instruction.trait, ctx));
  });
}
