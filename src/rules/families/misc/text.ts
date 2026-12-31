// Rules: rr.gains, rr.attachment-cards (data/rules/entries.json).
//
// A hero that gains the game text of a hero card attached to its Thorongil (22146:A:2): the records of the lent card are its own
// besides the ones it has. The card the attachment lends sits set aside (misc/collection.ts); only an attachment still on the hero
// lends, so the text goes with Thorongil.
import type { Effect } from "../../../catalog/boundary.ts";
import { codesWhere, recordCode } from "../../../catalog/effect-index.ts";

import { effectsOf } from "../../windows/listen.ts";
import { recordsOfFace } from "../dreamchaser/faces.ts";
import { unflippedStage } from "../quest/order.ts";
import { gainedRecords } from "../fellsummer/oldforest/gained.ts";
import type { PrintedCard } from "../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { textBlank } from "../attachments/hold.ts";

/** The hero card this attachment lends its host, or null: an attachment whose text box is blank lends nothing (rr.blank, 22146:A:2). */
export function lentBy(state: ScenarioState, attachmentId: string, cards: ReadonlyMap<string, PrintedCard>): CardInstance | null {
  const lent = state.cards[attachmentId]?.lends;
  return lent && !textBlank(state, attachmentId, cards) ? (state.cards[lent] ?? null) : null;
}

// The hero card an attachment of this card lends it, or null.
export function lentCard(state: ScenarioState, instance: CardInstance, cards: ReadonlyMap<string, PrintedCard>): CardInstance | null {
  for (const id of instance.attachments) {
    const lent = lentBy(state, id, cards);
    if (lent) return lent;
  }
  return null;
}

// The effect records of a card: those of its own code, and those of a hero card its attachments lend it.
export function effectsOfCard(state: ScenarioState, ctx: { effects: readonly Effect[]; cards: ReadonlyMap<string, PrintedCard> }, instance: CardInstance): readonly Effect[] {
  // A card shows one side (families/dreamchaser/faces.ts): the records of the side it does not show do not work.
  const own = unflippedStage(state, ctx, instance, recordsOfFace(instance, effectsOf(ctx, instance.code)));
  if (instance.attachments.length === 0) return own;
  const lent = lentCard(state, instance, ctx.cards);
  // A card may also gain the text of the cards attached to it (307080:A:2).
  return gainedRecords(state, ctx, instance, lent ? [...own, ...effectsOf(ctx, lent.code)] : own);
}

// The question "has a record of this timing" per timing, with its key and test built once.
type TimingQuestion = { key: string; matches: (effect: Effect) => boolean };
const TIMINGS = new Map<Effect["timing"], TimingQuestion>();

/** The codes of the cards that have a record of this timing: asked once before a scan over every card, then `mayHaveTiming` is a set lookup for each card. */
export function timingCodes(ctx: { effects: readonly Effect[] }, timing: Effect["timing"]): ReadonlySet<string> {
  let question = TIMINGS.get(timing);
  if (!question) {
    question = { key: `timing:${timing}`, matches: (effect) => effect.timing === timing };
    TIMINGS.set(timing, question);
  }
  return codesWhere(ctx.effects, question.key, question.matches);
}

/**
 * Whether `effectsOfCard` can hold a record of the timing `codes` (from `timingCodes`) names for the card: false when no record of its code has the timing
 * and no attachment lends it text, true otherwise (the card's face or stage may still leave it none). A scan over every card asks this before it reads each
 * one's records.
 */
export function mayHaveTiming(codes: ReadonlySet<string>, instance: Pick<CardInstance, "code" | "attachments">): boolean {
  // Shared engine: Gandalf's Villain side (`506087~villain`) is asked by the code its records are kept under (catalog/effect-index.ts, recordCode).
  return instance.attachments.length > 0 || codes.has(recordCode(instance.code));
}
