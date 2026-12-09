// Rules: rr.cannot, rr.play-and-put-into-play, rr.initiating-abilities-playing-cards (data/rules/entries.json); ledger lines 304107:A:1, 304110:A:2.
// The plays The Glittering Caves' player cards bar (docs/brief.md, The Glittering Caves player card readings): a card that cannot enter play (Wandering Spirit) and the allies and attachments a hand of more than 2 cards cannot play (Legacy of Gondolin).
// Both are asked by the family's `play` and `playReason` hooks, which the core's play checks, the put-into-play pick filter and the put-into-play verbs all ask.
import type { PlayHow } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { constantInstructions, constantVerbCodes } from "../../../interpret/constant-records.ts";
import { gameReads } from "../../../core/game-reads.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";

const HAND_BAR = '"verb":"LimitHandPlays"';

/** The `LimitHandPlays` in force that bars the card from being played from the hand by the seat: the card is in the hand, its type is one the verb names, and the hand holds more than `max` cards (the card itself counts, as it is still in the hand when the play is checked). */
function handBar(state: ScenarioState, cardId: string, ctx: ReduceContext, seat: number): { max: number } | null {
  const card = state.cards[cardId];
  if (card?.zone !== "hand" || !gameReads(state, ctx, HAND_BAR)) return null;
  const type = printedOf(ctx.cards, card.code).type;
  const held = state.seats[seat]?.hand.length ?? 0;
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb === "LimitHandPlays" && source.controller === seat && held > instruction.max && instruction.cardTypes.some((one) => one === type)) return { max: instruction.max };
  }
  return null;
}

/** Whether the card cannot enter play by any route: it is played from nowhere and no effect puts it into play (`CannotEnterPlay` on the card's own record). */
export function cannotEnter(state: ScenarioState, cardId: string, ctx: ReduceContext): boolean {
  const card = state.cards[cardId];
  return card != null && constantVerbCodes(ctx, "CannotEnterPlay").has(card.code);
}

/** The family's `play` hook: a card that cannot enter play is barred whether it is played or put into play, a card the hand bar names only when it is played. */
export function havenPlayBarred(state: ScenarioState, cardId: string, ctx: ReduceContext, how: PlayHow): boolean {
  return cannotEnter(state, cardId, ctx) || (how.putting !== true && handBar(state, cardId, ctx, how.seat ?? state.activeSeat) != null);
}

/** The family's `playReason` hook: the words of a refused play, for the seat whose hand holds the card (the hook is not told the seat). */
export function havenPlayRefusal(state: ScenarioState, cardId: string, ctx: ReduceContext): string | null {
  if (cannotEnter(state, cardId, ctx)) return "That card cannot enter play";
  const bar = handBar(state, cardId, ctx, state.cards[cardId]?.controller ?? state.activeSeat);
  return bar ? `You cannot play allies or attachments from a hand of more than ${bar.max} cards` : null;
}
