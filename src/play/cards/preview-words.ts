// The words the card preview says for the cards shown with a card (card-preview.tsx; docs/design-system-table.md, Cards). Pure, so a test reads them.

import { wordsNow, type Words } from "../../ui/words/index.ts";

type Said = { name: string; title?: string; detail?: string; role?: string; state?: ReadyState };

/** Whether a card shown with another stands ready or exhausted (table-preview.ts, readyState). */
export type ReadyState = "ready" | "exhausted";

/** The tag a row or chip of the preview shows for that state: "Ready" or "Exhausted", or null for a card that never exhausts. */
export function stateWord(card: Said, w: Words = wordsNow()): string | null {
  return card.state === "exhausted" ? w.cpExhausted : card.state === "ready" ? w.cpReady : null;
}

/** The role of a quest stage defeated before the one shown (table-preview.ts). */
export const EARLIER_STAGE = "Earlier stage";

/** The role of a quest stage a Response removed from the quest deck, which the players never played (table-preview.ts). */
export const REMOVED_STAGE = "Removed stage";

const isStage = (role: string | undefined) => role === EARLIER_STAGE || role === REMOVED_STAGE;

/** What the adjustable card announces as its value after a step: the title or name, its detail, then its place among the cards. */
export function previewValue(card: Said, at: number, count: number, w: Words = wordsNow()): string {
  return [card.title ?? card.name, ...(card.detail ? [card.detail] : []), w.cpPosition({ at: at + 1, count })].join(", ");
}

/** The same for a card of the hand, whose place is said in the hand: "Gandalf, 3 of 7 in the hand". */
export function handValue(card: Said, place: string): string {
  return [card.title ?? card.name, ...(card.detail ? [card.detail] : []), place].join(", ");
}

/** An earlier stage as a row of the wide list reads it: "Stage 1B · Three is Company"; any other card reads its name. */
export function rowName(card: Said): string {
  return isStage(card.role) && card.title ? `${card.title} · ${card.name}` : card.name;
}

/** The heading over the wide list: it names the earlier stages when it holds any, and only them when it opens on one (the quest advance screen's Earlier stages). */
export function listHeading(cards: readonly Said[], at: number, w: Words = wordsNow()): string {
  if (isStage(cards[0]?.role)) return w.cpEarlierStages;
  if (cards.some((card) => isStage(card.role))) return w.cpThisAndBefore;
  return at === 0 ? w.cpWithIt : w.cpCardAndWith;
}

/** A chip of the strip under an upright card: the name, role and state ("Steward of Gondor, Attachment, Ready"), an earlier stage with its place ("Stage 1B, Three is Company, Earlier stage"). */
export function chipLabel(card: Said, w: Words = wordsNow()): string {
  if (isStage(card.role) && card.title) return `${card.title}, ${card.name}, ${card.role}`;
  return [card.name, card.role, stateWord(card, w)].filter((part) => part != null && part !== "").join(", ");
}

/** What a row of the wide list says to a screen reader when its card has a state: its name, role and state ("Unexpected Courage, Attachment, Exhausted"); null without one, so the row's own words are its label. */
export function rowLabel(card: Said, w: Words = wordsNow()): string | null {
  const said = stateWord(card, w);
  if (said == null) return null;
  return [rowName(card), isStage(card.role) ? null : card.role, said].filter((part) => part != null && part !== "").join(", ");
}
