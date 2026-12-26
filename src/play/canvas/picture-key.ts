// Which picture a card shows (docs/architecture.md, Images): a card turned to its B side (a quest stage once it is revealed,
// rr.quest-cards-quest-deck) shows its side B picture, bundled as `<code>.B` (scripts/build/pack-scans.ts); every other card its code's.
// A build with no side B picture for the card falls back to side A (`pictureCode`). A hero that Fallen Into Evil made an enemy (`<code>~enemy`,
// rules/core/printed.ts) shows the hero's own card.
import { SIDE_B_SUFFIX } from "../../catalog/effect-index.ts";
import { fallenBase } from "../../rules/core/printed.ts";
import type { CardFace } from "../../rules/core/state.ts";

/** The picture key of a card as it lies: `<code>.B` on its B side, else its code. */
export function pictureKey(card: { code: string; face: CardFace }): string {
  // Twice: a side B card that turned coat holds two suffixes.
  const code = fallenBase(fallenBase(card.code));
  // A side B card of its own (`<code>~back`, fellsummer/side-b.ts) is drawn with its card's side B picture and named by its back.
  if (code.endsWith(SIDE_B_SUFFIX)) return `${code.slice(0, -SIDE_B_SUFFIX.length)}.B`;
  return card.face === "B" ? `${code}.B` : code;
}

/** The card code a picture key belongs to: side A's picture, and the card's name and text, are read by it. */
export function pictureCode(key: string): string {
  return fallenBase(fallenBase(key.endsWith(".B") ? key.slice(0, -2) : key));
}

/** A card's name by its picture key, as the canvas names a card everywhere; the id itself for a card the game does not hold. */
export function nameOfCard(cards: Readonly<Record<string, { code: string; face: CardFace } | undefined>>, id: string, nameOf: (key: string) => string): string {
  const card = cards[id];
  return nameOf(card ? pictureKey(card) : id);
}
