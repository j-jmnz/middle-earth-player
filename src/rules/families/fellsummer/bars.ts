// Rules: rr.attachment-cards, alep.faq-309037, alep.faq-309046 (data/rules/entries.json); ledger lines 309039:A:1, 309046:A:1.
// What bars a card from entering play: `CannotEnterUnless` ("Cannot enter play unless Fulfil Your Oath is in the victory display", the Oathbreaker allies), and the cap on Wall cards one player controls ("You cannot control more than 2 Wall cards", Ring Wall A: `ControlLimit`).
import { textBlank } from "../attachments/hold.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";
import { hasTrait, holds } from "../../interpret/conditions.ts";
import type { Focus, PlayHow } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";

/** The ControlLimit rules a seat is under: those of the entering card and of every card the seat controls in play. */
function limitsOf(state: ScenarioState, cardId: string, seat: number, ctx: ReduceContext): { trait: string; max: number }[] {
  const found: { trait: string; max: number }[] = [];
  // The card entering, and each card the seat controls in play whose text box is not blank (rr.blank).
  const held = Object.values(state.cards).filter((other) => inPlay(other.zone) && other.controller === seat && !textBlank(state, other.id, ctx.cards));
  const codes = new Set([state.cards[cardId]?.code ?? "", ...held.map((other) => other.code)]);
  for (const code of codes) {
    for (const effect of effectsOf(ctx, code)) {
      if (effect.timing !== "constant") continue;
      for (const instruction of effect.instructions) if (instruction.verb === "ControlLimit") found.push({ trait: instruction.trait, max: instruction.max });
    }
  }
  return found;
}

/** The reason a card may not enter play (played, put into play, or played from the discard pile), or null. */
export function enterReason(state: ScenarioState, cardId: string, ctx: ReduceContext, how: PlayHow = {}): string | null {
  const card = state.cards[cardId];
  if (!card) return null;
  const seat = how.seat ?? card.controller ?? state.activeSeat;
  const scope = { actor: seat, sourceId: cardId, returned: 0 };
  for (const effect of effectsOf(ctx, card.code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb === "CannotEnterUnless" && !holds(state, instruction.condition, scope, ctx)) return "That card cannot enter play yet";
    }
  }
  for (const { trait, max } of limitsOf(state, cardId, seat, ctx)) {
    if (!hasTrait(state, cardId, trait, ctx)) continue;
    const held = Object.values(state.cards).filter((other) => other.id !== cardId && inPlay(other.zone) && other.controller === seat && hasTrait(state, other.id, trait, ctx));
    if (held.length >= max) return `A player cannot control more than ${max} ${trait} cards`;
  }
  return null;
}

/** ClearWallRow: the allies the source Wall put between the Walls are no longer there. */
export function clearWallRow(state: ScenarioState, focus: Focus): ScenarioState {
  const kept = state.modifiers.filter((modifier) => !(modifier.stat === "betweenWalls" && modifier.sourceId === focus.sourceId));
  return kept.length === state.modifiers.length ? state : { ...state, modifiers: kept };
}
