// The web and the desktop say "Click" where the phone says "Tap" (docs/design-system.md, Standards; text.canvaskit.tsx), except the web app where the main pointer is a finger and the desktop on a touchscreen. An instruction the app words for a finger ("Tap
// again: planning ends", "Tap a hero to take one resource", "Tap to skip") is read by a player with a mouse, who clicks. The sentences live in about sixty words modules and
// in the generated asks files, so they are said once, for the phone, and this turns the word on its way to the screen. Only the app's own Text passes through it
// (a screen reader's labels and hints keep the platform's words: "Double tap" is a screen reader's gesture).
import type { ReactNode } from "react";

import type { Language } from "../words/languages.ts";
import { tapWordsStay } from "./main-pointer";

// The sentences whose gesture has no mouse twin by a plain swap come first: a double tap is a click (a mouse has no use for two), a hold is a right click, and a swipe has no click at all.
// The dock's note for a hand with plays is the one line the folded dock holds at the smallest window (844 x 390), where the phone's words reach "or dr…": a mouse says it in 37 characters.
type Swap = readonly (readonly [RegExp, string])[];

const ENGLISH: Swap = [
  [/\bTap a glowing card to play it, or drag it\./g, "Click or drag a glowing card to play."],
  [/\bDouble tap to\b/g, "Click to"],
  [/\bdouble tap to\b/g, "click to"],
  [/\bHold a card to read it\b/g, "Right-click a card to read it"],
  [/\btap or swipe it\b/g, "click it"],
  [/\bTap\b/g, "Click"],
  [/\btap\b/g, "click"],
  [/\btapped\b/g, "clicked"],
];

// The Italian table says the same swaps (src/ui/words/messages/it): Tocca is Clicca, a double tap is a click, a hold is a right click, and "Un tocco" (the One tap setting) is "Un clic". A bare "tocco" is the touch the Accessibility page names, and stays.
// "Tieni premuto" turns only where it leads an instruction ("Tieni premuto per leggerla"), never "Tieni premuto Alt", a key.
const ITALIAN: Swap = [
  [/\bTocca una carta luminosa per giocarla, o trascinala\./g, "Clicca o trascina una carta luminosa."],
  [/\bDoppio tocco per\b/g, "Clic per"],
  [/\bdoppio tocco per\b/g, "clic per"],
  [/\bTieni premuto (?=per |sull')/g, "Clic destro "],
  [/\bsecondo tocco\b/g, "secondo clic"],
  [/\b([Uu])n tocco\b/g, "$1n clic"],
  [/\bTocca\b/g, "Clicca"],
  [/\btocca\b/g, "clicca"],
  [/\btocchi\b/g, "clicchi"],
];

const SWAPS: Readonly<Record<Language, Swap>> = { en: ENGLISH, it: ITALIAN };

// A string with none of these letters has nothing to swap, so it is returned as it was.
const HINT: Readonly<Record<Language, RegExp>> = { en: /ap|Hold/, it: /occ|Tieni/ };

/** A sentence with the phone's tap worded for a mouse, by the language of the sentence. */
export function clickWords(text: string, language: Language = "en"): string {
  let said = text;
  for (const [from, to] of SWAPS[language]) said = said.replace(from, to);
  return said;
}

// The web app on a phone or a tablet, and the desktop on a touchscreen PC, are touched, not clicked: there the phone's own words stay (main-pointer.ts, tapWordsStay). The
// browser dev build keeps the swap whatever the screen.
const wordsStay = tapWordsStay;

/** A Text's children with every string worded for a mouse; a node that holds no such word is returned as it was (the same object, so nothing re-renders for it). */
export function clickChildren(children: ReactNode, language: Language = "en"): ReactNode {
  if (wordsStay()) return children;
  if (typeof children === "string") return HINT[language].test(children) ? clickWords(children, language) : children;
  if (!Array.isArray(children)) return children;
  let changed = false;
  const said = children.map((child: ReactNode) => {
    const next = clickChildren(child, language);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? said : children;
}
