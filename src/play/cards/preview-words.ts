// The words the card preview says for the cards shown with a card (card-preview.tsx; docs/design-system-table.md, Cards). Pure, so a test reads them.

type Said = { name: string; title?: string; detail?: string; role?: string; state?: ReadyState };

/** Whether a card shown with another stands ready or exhausted (table-preview.ts, readyState). */
export type ReadyState = "ready" | "exhausted";

/** The tag a row or chip of the preview shows for that state: "Ready" or "Exhausted", or null for a card that never exhausts. */
export function stateWord(card: Said): string | null {
  return card.state === "exhausted" ? "Exhausted" : card.state === "ready" ? "Ready" : null;
}

/** The role of a quest stage defeated before the one shown (table-preview.ts). */
export const EARLIER_STAGE = "Earlier stage";

/** The role of a quest stage a Response removed from the quest deck, which the players never played (table-preview.ts). */
export const REMOVED_STAGE = "Removed stage";

const isStage = (role: string | undefined) => role === EARLIER_STAGE || role === REMOVED_STAGE;

/** What the adjustable card announces as its value after a step: the title or name, its detail, then its place among the cards. */
export function previewValue(card: Said, at: number, count: number): string {
  return [card.title ?? card.name, ...(card.detail ? [card.detail] : []), `${at + 1} of ${count}`].join(", ");
}

/** An earlier stage as a row of the wide list reads it: "Stage 1B · Three is Company"; any other card reads its name. */
export function rowName(card: Said): string {
  return isStage(card.role) && card.title ? `${card.title} · ${card.name}` : card.name;
}

/** The heading over the wide list: it names the earlier stages when it holds any, and only them when it opens on one (the quest advance screen's Earlier stages). */
export function listHeading(cards: readonly Said[], at: number): string {
  if (isStage(cards[0]?.role)) return "Earlier stages";
  if (cards.some((card) => isStage(card.role))) return "This stage and before";
  return at === 0 ? "With it" : "The card and what is with it";
}

/** A chip of the strip under an upright card: the name, role and state ("Steward of Gondor, Attachment, Ready"), an earlier stage with its place ("Stage 1B, Three is Company, Earlier stage"). */
export function chipLabel(card: Said): string {
  if (isStage(card.role) && card.title) return `${card.title}, ${card.name}, ${card.role}`;
  return [card.name, card.role, stateWord(card)].filter((part) => part != null && part !== "").join(", ");
}

/** What a row of the wide list says to a screen reader when its card has a state: its name, role and state ("Unexpected Courage, Attachment, Exhausted"); null without one, so the row's own words are its label. */
export function rowLabel(card: Said): string | null {
  const said = stateWord(card);
  if (said == null) return null;
  return [rowName(card), isStage(card.role) ? null : card.role, said].filter((part) => part != null && part !== "").join(", ");
}
