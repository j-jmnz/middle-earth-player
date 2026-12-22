// Rules: alep.wolf-deck (data/rules/entries.json); ledger lines 307064:A:1, 307068:A:2, 307075:A:1, 307099:A:1, 307102:B:1. The Wolf deck of Sundown on the Shire: the non-unique Wolf enemies, shuffled apart from the encounter deck with a discard pile of
// their own (core/piles.ts DECKS.wolf; a card of it that leaves play is routed there by moveCard, and the shared settle refills an empty deck). Shadow cards still come from the encounter deck.
import type { Instruction } from "../../../../catalog/boundary.ts";

import { currentCause, ruleCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { refillDeck, reshuffleIntoDeck } from "../../../core/decks.ts";
import { DECKS, topOf } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import { flagged, livingSeats, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { characters } from "../../../combat/combat.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { engageWith } from "../../../quest/quest.ts";
import { askTarget } from "../../../windows/choices.ts";
import { startReveal } from "../../../windows/frames.ts";
import { moveEncounter } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { markPicked, queueFront } from "../../play/refs.ts";

type Reveal = Extract<Instruction, { verb: "SundownRevealWolf" }>;

/** SundownBuildWolfDeck: the set aside non-unique Wolf enemies make the Wolf deck, shuffled with the game's seed. */
export function buildWolfDeck(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const ids = Object.values(state.cards)
    .filter((card) => {
      const printed = printedOf(ctx.cards, card.code);
      return card.zone === "setAside" && printed.type === "enemy" && !printed.isUnique && printed.traits.includes("Wolf");
    })
    .map((card) => card.id);
  return reshuffleIntoDeck(state, DECKS.wolf, ids, steps, currentCause(steps, UNATTRIBUTED));
}

/** SundownRevealWolf: the top card of the Wolf deck is revealed by the acting player, or, with both piles empty, the players discard a character (alep.wolf-deck). */
export function revealWolf(state: ScenarioState, instruction: Reveal, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.lost || state.seats[focus.seat]?.eliminated) return state;
  const filled = refillDeck(state, DECKS.wolf, steps);
  const top = topOf(filled, DECKS.wolf.deck);
  if (top) return startReveal(filled, focus.seat, ctx, steps, top, instruction.engage ? { engage: true } : {});
  const options = livingSeats(filled).flatMap((seat) => characters(filled, seat, ctx.cards));
  if (options.length === 0) return filled;
  const chosen = focus.chosen ?? (options.length === 1 ? options[0] : undefined);
  if (chosen == null) return askTarget(filled, { instruction, seat: filled.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return queueFront(markPicked(filled, chosen), [{ instruction: { verb: "Discard", target: { kind: "picked" } }, seat: filled.firstPlayer, chosen: null, cause: ruleCause("alep.wolf-deck") }]);
}

/**
 * Where a card revealed "from the encounter deck" comes from while the table holds `sundownWolfReveals` (307075:A:1, 307102:B:1): the state and the top card of the Wolf deck, or null when nothing holds it. An empty Wolf deck and discard pile leave no card
 * and push the reveal that asks for a character to discard (alep.wolf-deck). Called by startReveal (windows/frames.ts).
 */
export function wolfRevealSource(state: ScenarioState, steps: EngineStep[]): { state: ScenarioState; top: string | undefined } | null {
  if (state.modifiers.length === 0 || !flagged(state, "table", "sundownWolfReveals")) return null;
  const filled = refillDeck(state, DECKS.wolf, steps);
  const top = topOf(filled, DECKS.wolf.deck);
  if (top) return { state: filled, top };
  return {
    state: pushEffectFrame(filled, { frame: "ResolveEffect", sourceId: null, actor: filled.firstPlayer, peril: false, effectId: "alep.wolf-deck", instructions: [{ verb: "SundownRevealWolf" }], cancel: null, blockCancel: null, cause: ruleCause("alep.wolf-deck") }, steps),
    top: undefined,
  };
}

/** SundownDiscardWolfTop (307068:A:2): the top card of the Wolf deck goes to the Wolf discard pile, or engages the acting player when it has the title. */
export function discardWolfTop(state: ScenarioState, instruction: Extract<Instruction, { verb: "SundownDiscardWolfTop" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const filled = refillDeck(state, DECKS.wolf, steps);
  const top = topOf(filled, DECKS.wolf.deck);
  const card = top ? filled.cards[top] : undefined;
  if (!top || !card) return filled;
  if (printedOf(ctx.cards, card.code).name !== instruction.engage) return moveCard(filled, top, { zone: "encounterDiscard" });
  return filled.cards[top] && !filled.seats[focus.seat]?.eliminated ? engageWith(moveEncounter(filled, top, "staging", focus.seat, ctx, steps), focus.seat, top, steps) : filled;
}
