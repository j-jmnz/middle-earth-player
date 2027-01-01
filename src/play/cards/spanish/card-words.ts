// A card's words in the card text's language (the Card text setting; docs/architecture.md, Spanish card text), as the card page and the large card view draw them. Spanish is a display value only: every
// reader that parses or compares a card's name or text keeps the English one. A name, the traits and a text each fall back to English alone, and a text is never half Spanish. The catalog's rows come
// through `cardWordsSource`, which the screens fill (src/screens/data/spanish/card-words.ts).
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { tableSettings } from "../../../ui/table-settings.ts";
import { shownCardTextLanguage } from "../../../ui/words/languages.ts";
import type { PictureSource } from "../../canvas/table-canvas-types.ts";
import type { PreviewCard } from "../card-preview.tsx";

/** One side's Spanish row of card_words; a null column reads as the English one. */
export type SideWords = { name: string | null; traits: string | null; text: string | null; shadow: string | null };

/** A card's Spanish rows by side, and its English traits line for a side with no Spanish one. `backTraits` is side B's own line where side B is a card of another kind (cards.back_face). */
export type CardWords = { englishTraits: string | null; backTraits?: string | null; A?: SideWords; B?: SideWords };

export type CardWordsReader = (code: string) => CardWords;

/** What a view draws for one side of a card in Spanish. */
export type ShownWords = {
  name: string;
  // The English name, drawn small under the Spanish one; null when the two are the same.
  englishName: string | null;
  traits: string | null;
  // The traits are Spanish ones, so a screen reader says them in Spanish.
  spanishTraits: boolean;
  text: string | null;
  // The text is the English one because no checked Spanish one exists: a small line says so.
  inEnglish: boolean;
};

export const cardWordsSource = createStore<{ read: CardWordsReader | null }>()(() => ({ read: null }));

/** The reader of Spanish card words while the card text is Spanish, else null. */
export function useCardWords(): CardWordsReader | null {
  const spanish = useStore(tableSettings, (state) => shownCardTextLanguage(state.settings.cardTextLanguage, state.settings.language) === "es");
  const read = useStore(cardWordsSource, (state) => state.read);
  return spanish ? read : null;
}

// A contract's or player objective's Spanish text holds both sides under these headings, as its English text holds "Side A" and "Side B".
const SIDE_HEADING = /^(?:<b>)?\s*Lado ([AB])\s*\.?\s*(?:<\/b>)?\s*\.?$/;

// The text of one side of a two-sided block, or null when the block has no such heading.
function sideOfBlock(block: string, side: "A" | "B"): string | null {
  const lines = block.split("\n");
  const at = lines.findIndex((line) => SIDE_HEADING.exec(line)?.[1] === "B");
  if (at < 0) return null;
  if (side === "B") return lines.slice(at + 1).join("\n");
  return lines.slice(0, at).filter((line) => SIDE_HEADING.exec(line)?.[1] !== "A").join("\n");
}

/**
 * The words of one side. `english` is what the view draws without Spanish: the side's English name and text. The Spanish shadow effect follows the text (the build shows a text and its shadow together or
 * neither, checks.ts). An English text that still holds both sides of a two-sided card keeps the Spanish block whole.
 */
export function shownWords(english: { name: string; text: string | null | undefined }, words: CardWords, side: "A" | "B"): ShownWords {
  const row = words[side];
  const name = row?.name ?? (side === "B" ? words.A?.name : null) ?? english.name;
  const oneSide = !english.text?.includes("Side B");
  const front = words.A?.text ?? null;
  const own = row?.text ?? null;
  const main = side === "B" ? (own ?? (front === null ? null : sideOfBlock(front, "B"))) : own === null || !oneSide ? own : (sideOfBlock(own, "A") ?? own);
  const spanish = [main, row?.shadow ?? null].filter((part) => part !== null && part !== "").join("\n");
  const shows = spanish !== "" && (!english.text || (main !== null && main !== ""));
  const otherCard = side === "B" && words.backTraits !== undefined;
  const ownTraits = (otherCard ? words.B : words.A)?.traits ?? null;
  return {
    name,
    englishName: name === english.name ? null : english.name,
    traits: ownTraits ?? (otherCard ? (words.backTraits ?? null) : words.englishTraits),
    spanishTraits: ownTraits !== null,
    text: shows ? spanish : (english.text ?? null),
    inEnglish: !shows && Boolean(english.text),
  };
}

/**
 * A card of the large view with its Spanish words: its name (and the title or detail that repeats it) in Spanish, and `spanish` for the block that shows its traits and text. Its English `text` stays as
 * it is. A facedown card (Reanimated Dead, Lost Island) shows no card's words.
 */
export function inSpanish(card: PreviewCard, read: CardWordsReader): PreviewCard {
  if (card.faceless === true || card.lostIsland === true) return card;
  const words = shownWords({ name: card.name, text: card.text }, read(card.code.replace(/~back$/, "")), card.side ?? "A");
  const title = card.title?.startsWith(card.name) ? words.name + card.title.slice(card.name.length) : card.title;
  return { ...card, name: words.name, ...(title === undefined ? {} : { title }), ...(card.detail === card.name ? { detail: words.name } : {}), spanish: words };
}

/** Whether a card's picture is a Spanish one: the kept files of the Spanish pictures stand in a `pictures-es` folder on every platform (src/screens/images/language/files.ts). A Spanish picture that is not held is drawn with the English one, which is not. */
export const isSpanishPicture = (source: PictureSource | null): boolean => typeof source === "object" && source !== null && source.uri.includes("/pictures-es/");
