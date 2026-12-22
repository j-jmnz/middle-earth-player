// The words that go with a gamepad (docs/design-system-table.md, Gamepad): the list of buttons the ? sheet and Settings show, and "Press" where the phone says "Tap" while the pad is in use (click-words.ts asks).
import type { Language } from "../../words/languages.ts";
import { groupWord, wordsNow, type Words } from "../../words/index.ts";

// In the order the list shows them. The names and what each does are the words table's (src/ui/words/messages/en/shortcuts.po), by id.
export const PAD_ROWS = ["move", "a", "b", "x", "y", "shoulders", "scroll", "view", "menu"] as const;

export type PadRow = { keys: string; does: string };

/** The list in the words table's language. With A and B swapped each does what the other did. */
export function padRows(swap: boolean, w: Words = wordsNow()): readonly PadRow[] {
  const other: Readonly<Record<string, string>> = swap ? { a: "b", b: "a" } : {};
  return PAD_ROWS.map((id) => ({ keys: groupWord(w.padKeys, id), does: groupWord(w.padDoes, other[id] ?? id) }));
}

type Swap = readonly (readonly [RegExp, string])[];

// A double tap is one press, a hold is a press of Y (which never changes place, as A and B do), and a swipe or a drag has no button. The Italian, Spanish and German verbs are those the lists above use.
const SWAPS: Readonly<Record<Language, Swap>> = {
  en: [
    [/\bTap a glowing card to play it, or drag it\./g, "Press a glowing card to play it."],
    [/\bDouble tap to\b/g, "Press to"],
    [/\bdouble tap to\b/g, "press to"],
    [/\bHold a card to read it\b/g, "Press Y on a card to read it"],
    [/\btap or swipe it\b/g, "press it"],
    [/\bTap\b/g, "Press"],
    [/\btap\b/g, "press"],
    [/\btapped\b/g, "pressed"],
  ],
  it: [
    [/\bTocca una carta luminosa per giocarla, o trascinala\./g, "Premi una carta luminosa per giocarla."],
    [/\bDoppio tocco per\b/g, "Premi per"],
    [/\bdoppio tocco per\b/g, "premi per"],
    [/\bTieni premuto (?=per |sull')/g, "Premi Y "],
    [/\bsecondo tocco\b/g, "secondo clic"],
    [/\b([Uu])n tocco\b/g, "$1n clic"],
    [/\bTocca\b/g, "Premi"],
    [/\btocca\b/g, "premi"],
    [/\btocchi\b/g, "premi"],
  ],
  es: [
    [/\bToca una carta resplandeciente para jugarla, o arrástrala\./g, "Pulsa una carta resplandeciente para jugarla."],
    [/\bMantén pulsada una carta para leerla\b/g, "Pulsa Y en una carta para leerla"],
    [/\bToca\b/g, "Pulsa"],
    [/\btoca\b/g, "pulsa"],
    [/\btoques\b(?= [A-ZÁÉÍÓÚ«])/g, "pulses"],
    [/\b(al|debe|puedes) tocar\b/g, "$1 pulsar"],
    [/\bHas tocado\b/g, "Has pulsado"],
    [/\b([Uu])n toque\b/g, "$1na pulsación"],
    [/\bsegundo toque\b/g, "segunda pulsación"],
  ],
  // "Tippe auf X" keeps its "auf": "Drücke auf X".
  de: [
    [/\bTippe auf eine leuchtende Karte, um sie zu spielen, oder ziehe sie\./g, "Drücke auf eine leuchtende Karte, um sie zu spielen."],
    [/\bHalte eine Karte gedrückt, um sie zu lesen\b/g, "Drücke Y auf einer Karte, um sie zu lesen"],
    [/\bgetippt\b/g, "gedrückt"],
    [/\bTippe\b/g, "Drücke"],
    [/\btippe\b/g, "drücke"],
    [/\bTippen\b/g, "Drücken"],
    [/\btippen\b/g, "drücken"],
    [/\btippst\b/g, "drückst"],
    [/\btippt\b/g, "drückt"],
    [/\b(Ein|Auf|zweiten) Tipp\b/g, "$1 Druck"],
  ],
};

/** A sentence with the phone's tap worded for a gamepad, by the language of the sentence. */
export function pressWords(text: string, language: Language = "en"): string {
  let said = text;
  for (const [from, to] of SWAPS[language]) said = said.replace(from, to);
  return said;
}
