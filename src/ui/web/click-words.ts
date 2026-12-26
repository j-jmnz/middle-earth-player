// The web and the desktop say "Click" where the phone says "Tap" (docs/design-system.md, Standards; text.canvaskit.tsx), except the web app where the main pointer is a finger and the desktop on a touchscreen. An instruction the app words for a finger ("Tap
// again: planning ends", "Tap a hero to take one resource", "Tap to skip") is read by a player with a mouse, who clicks. The sentences live in about sixty words modules and
// in the generated asks files, so they are said once, for the phone, and this turns the word on its way to the screen. Only the app's own Text passes through it
// (a screen reader's labels and hints keep the platform's words: "Double tap" is a screen reader's gesture).
import type { ReactNode } from "react";

import type { Language } from "../words/languages.ts";
import { pressWords } from "./gamepad/pad-words.ts";
import { tapWordsStay } from "./main-pointer";

// The sentences whose gesture has no mouse twin by a plain swap come first: a double tap is a click (a mouse has no use for two), a hold is a right click, and a swipe has no click at all.
// The dock's note for a hand with plays is the one line the folded dock holds at the smallest window (844 x 390), where the phone's words reach "or dr…": a mouse says it in 37 characters.
type Swap = readonly (readonly [RegExp, string | ((match: string, ...groups: string[]) => string)])[];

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

// The Spanish table (src/ui/words/messages/es): Toca is Haz clic en (Haz clic alone before "para", "dos veces" and a "de nuevo" that ends the clause or leads to "para"; "Toca de nuevo la carta" stays Haz clic en), the tapping forms are hacer clic, a hold on a
// card is a right click, and "Un toque" (the One tap setting) is "Un clic". A hold on anything else (a message, an address) stays.
const SPANISH: Swap = [
  [/\bToca una carta resplandeciente para jugarla, o arrástrala\./g, "Haz clic o arrastra una carta resplandeciente."],
  [/\bMantén pulsada una carta para leerla\b/g, "Haz clic derecho en una carta para leerla"],
  [/\b([Tt])oca (?=de nuevo(?=[:.,]|$| para)|para |dos veces)/g, (_match: string, t: string) => `${t === "T" ? "H" : "h"}az clic `],
  [/\b([Tt])oca\b/g, (_match: string, t: string) => `${t === "T" ? "H" : "h"}az clic en`],
  [/\btoques\b(?= [A-ZÁÉÍÓÚ«])/g, "hagas clic en"],
  [/\b(al|debe|puedes) tocar\b/g, "$1 hacer clic en"],
  [/\bHas tocado\b/g, "Has hecho clic en"],
  [/\b([Uu])n toque\b/g, "$1n clic"],
  [/\bsegundo toque\b/g, "segundo clic"],
];

// The German table (src/ui/words/messages/de): Tippe is Klicke, tippen is klicken, a hold on a card is a right click, and "Ein Tipp" (the One tap setting) is "Ein Klick".
// "Tipp:" alone is a hint, not a tap, and stays; so does a hold on anything else.
const GERMAN: Swap = [
  [/\bTippe auf eine leuchtende Karte, um sie zu spielen, oder ziehe sie\./g, "Klicke oder ziehe eine leuchtende Karte."],
  [/\bHalte eine Karte gedrückt, um sie zu lesen\b/g, "Rechtsklicke eine Karte, um sie zu lesen"],
  [/\bgetippt\b/g, "geklickt"],
  [/\b([Tt])ipp(e|en|st|t)\b/g, (_match: string, t: string, end: string) => `${t === "T" ? "K" : "k"}lick${end}`],
  [/\b(Ein|Auf|zweiten) Tipp\b/g, "$1 Klick"],
];

// The French table (src/ui/words/messages/fr): Touchez is Cliquez sur, and Cliquez alone before "à nouveau", "pour" and "deux fois"; a hold on a card is a right click, and "Un appui" (the One tap setting) is "Un clic".
const FRENCH: Swap = [
  [/\bTouchez une carte lumineuse pour la jouer, ou faites-la glisser\./g, "Cliquez ou glissez une carte lumineuse."],
  [/\bMaintenez l’appui sur une carte pour la lire\b/g, "Faites un clic droit sur une carte pour la lire"],
  [/\b([Tt])ouchez (?=(?:à nouveau|pour|deux fois)(?![\wà-ÿ]))/g, (_match: string, t: string) => `${t === "T" ? "C" : "c"}liquez `],
  [/\b([Tt])ouchez(?![\wà-ÿ])/g, (_match: string, t: string) => `${t === "T" ? "C" : "c"}liquez sur`],
  [/\b(Un|un|deuxième|second) appui\b/g, "$1 clic"],
];

// The Portuguese table (src/ui/words/messages/pt): Toque is Clique in every form, tocar is clicar, a hold on a card is a right click, and "Um toque" (the One tap setting) is "Um clique".
const PORTUGUESE: Swap = [
  [/\bToque em uma carta brilhante para jogá-la ou arraste-a\./g, "Clique ou arraste uma carta brilhante."],
  [/\bSegure uma carta para ler\b/g, "Clique com o botão direito em uma carta para ler"],
  [/\b([Uu])m toque\b/g, "$1m clique"],
  [/\bsegundo toque\b/g, "segundo clique"],
  [/\b([Tt])oque(?= (?:em|no|na|nos|nas|para|de novo|duas vezes)(?![\wà-ÿ]))/g, (_match: string, t: string) => `${t === "T" ? "C" : "c"}lique`],
  [/\b([Tt])oc(ar|ou)(?![\wà-ÿ])/g, (_match: string, t: string, end: string) => `${t === "T" ? "C" : "c"}lic${end}`],
];

const SWAPS: Readonly<Record<Language, Swap>> = { en: ENGLISH, it: ITALIAN, es: SPANISH, de: GERMAN, fr: FRENCH, pt: PORTUGUESE };

// A string with none of these letters has nothing to swap, so it is returned as it was.
const HINT: Readonly<Record<Language, RegExp>> = { en: /ap|Hold/, it: /occ|Tieni/, es: /oca|oque|Mantén/, de: /ipp|Halte/, fr: /ouchez|appui/, pt: /oque|oca|ocou|Segure/ };

/** A sentence with the phone's tap worded for a mouse, by the language of the sentence. */
export function clickWords(text: string, language: Language = "en"): string {
  let said = text;
  // The two branches call `replace` with a string and with a function: its overloads take one or the other, not their union.
  for (const [from, to] of SWAPS[language]) said = typeof to === "string" ? said.replace(from, to) : said.replace(from, to);
  return said;
}

// The web app on a phone or a tablet, and the desktop on a touchscreen PC, are touched, not clicked: there the phone's own words stay (main-pointer.ts, tapWordsStay). The
// browser dev build keeps the swap whatever the screen.
const wordsStay = tapWordsStay;

/** A Text's children with every string worded for a mouse, or for a gamepad while `pad` (the input in use, a touchscreen or not); a node that holds no such word is returned as it was (the same object, so nothing re-renders for it). */
export function clickChildren(children: ReactNode, language: Language = "en", pad = false): ReactNode {
  if (!pad && wordsStay()) return children;
  if (typeof children === "string") return HINT[language].test(children) ? (pad ? pressWords : clickWords)(children, language) : children;
  if (!Array.isArray(children)) return children;
  let changed = false;
  const said = children.map((child: ReactNode) => {
    const next = clickChildren(child, language, pad);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? said : children;
}
