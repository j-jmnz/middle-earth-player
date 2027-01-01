// The Spanish card names the screens outside a game list, sort and search by while the card text is Spanish (docs/architecture.md, Spanish card text).
// A display value only: every reader that compares, saves or exports a card's name keeps the English one. The catalog's words come through `cardNamesSource`,
// which the screens fill (src/screens/data/spanish/card-names.ts): each list is read once per catalog, on the first screen that asks, and never while the card text is English.
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { tableSettings } from "../../../ui/table-settings.ts";
import { shownCardTextLanguage } from "../../../ui/words/languages.ts";
import { inLanguage } from "./spoken.ts";

/** Spanish name by card code; a card with none is left out and shows its English name. */
export type SpanishNames = ReadonlyMap<string, string>;

/** What the search reads of a card in Spanish: side A's name, traits and text (the Shadow effect with it); a null field has no checked Spanish. */
export type SpanishCardWords = { name: string | null; traits: string | null; text: string | null };
export type SpanishWords = ReadonlyMap<string, SpanishCardWords>;

export const cardNamesSource = createStore<{ names: (() => SpanishNames) | null; words: (() => SpanishWords) | null }>()(() => ({ names: null, words: null }));

/** The name a list draws for a card: the Spanish one, else the English one it is handed. */
export type ShownName = (code: string, english: string) => string;

const english: ShownName = (_code, name) => name;
// One function per map of names, so a memo that takes it holds until the language or the catalog changes.
const namers = new WeakMap<SpanishNames, ShownName>();

export function shownNameOf(names: SpanishNames | null): ShownName {
  if (names === null) return english;
  let found = namers.get(names);
  if (!found) {
    found = (code, name) => names.get(code) ?? name;
    namers.set(names, found);
  }
  return found;
}

const spanish = (state: ReturnType<typeof tableSettings.getState>): boolean => shownCardTextLanguage(state.settings.cardTextLanguage, state.settings.language) === "es";

/** The Spanish names while the card text is Spanish, else null. */
export function useSpanishNames(): SpanishNames | null {
  const on = useStore(tableSettings, spanish);
  const read = useStore(cardNamesSource, (state) => state.names);
  return on && read ? read() : null;
}

/** The reader of the Spanish words the search looks through, else null. It is called on the first key pressed, not before. */
export function useSpanishSearch(): (() => SpanishWords) | null {
  const on = useStore(tableSettings, spanish);
  const read = useStore(cardNamesSource, (state) => state.words);
  return on ? read : null;
}

export function useShownName(): ShownName {
  return shownNameOf(useSpanishNames());
}

/** `useShownName` for a sentence made on a tap (the deck editor's toasts), never during a render. */
export function shownNameNow(code: string, name: string): string {
  const read = cardNamesSource.getState().names;
  return read && spanish(tableSettings.getState()) ? (read().get(code) ?? name) : name;
}

/** The props of a Text that draws a card's name: printed words, which the web does not reword, in the language the name is in. */
export function printedName(shown: string, name: string): { verbatim: true } {
  return { verbatim: true, ...inLanguage(shown === name ? undefined : "es") };
}

let collator: Intl.Collator | null = null;
// The marks a Spanish name opens with: "¡Adelante, Eorlingas!" stands under A.
const OPENING = /^[¡¿!?"«“]+/;

/** Spanish alphabetical order: ñ after n, accents and case after the letter, an opening mark not counted. */
export function spanishCompare(left: string, right: string): number {
  collator ??= new Intl.Collator("es");
  return collator.compare(left.replace(OPENING, ""), right.replace(OPENING, ""));
}

/** Cards in the order of the names they show, then by code. `shownName` is set on every card while the names are Spanish (editor-cards.ts). */
export function byShownName(left: { code: string; name: string; shownName?: string }, right: { code: string; name: string; shownName?: string }): number {
  const byName = left.shownName === undefined && right.shownName === undefined ? left.name.localeCompare(right.name) : spanishCompare(left.shownName ?? left.name, right.shownName ?? right.name);
  return byName || left.code.localeCompare(right.code);
}
