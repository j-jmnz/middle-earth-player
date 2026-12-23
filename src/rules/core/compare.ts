// Deterministic orders for the engine: the same result on every JavaScript engine, which `localeCompare` is not (docs/architecture.md, Engine). A guard
// (its determinism test) refuses `localeCompare` and the clock in `src/rules`. Pure.

/** Code-unit order: the order of ids that are not numbered and of card codes (digits only, so it is also their numeric order). */
export const compareText = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0);

const isDigit = (code: number): boolean => code >= 48 && code <= 57;

/** Ids in natural order, numbers by their value ("i9" before "i10"): the order a seed picks among, so one seed always picks the same card. */
export function compareIds(left: string, right: string): number {
  let at = 0;
  let to = 0;
  while (at < left.length && to < right.length) {
    const l = left.charCodeAt(at);
    const r = right.charCodeAt(to);
    if (isDigit(l) && isDigit(r)) {
      let lEnd = at;
      let rEnd = to;
      while (lEnd < left.length && isDigit(left.charCodeAt(lEnd))) lEnd += 1;
      while (rEnd < right.length && isDigit(right.charCodeAt(rEnd))) rEnd += 1;
      let lStart = at;
      let rStart = to;
      while (lStart < lEnd - 1 && left.charCodeAt(lStart) === 48) lStart += 1;
      while (rStart < rEnd - 1 && right.charCodeAt(rStart) === 48) rStart += 1;
      const byLength = lEnd - lStart - (rEnd - rStart);
      if (byLength !== 0) return byLength < 0 ? -1 : 1;
      const byValue = compareText(left.slice(lStart, lEnd), right.slice(rStart, rEnd));
      if (byValue !== 0) return byValue;
      at = lEnd;
      to = rEnd;
    } else {
      if (l !== r) return l < r ? -1 : 1;
      at += 1;
      to += 1;
    }
  }
  return left.length - at === right.length - to ? 0 : left.length - at < right.length - to ? -1 : 1;
}

// A card title's order is the dictionary order the players know: case and accents do not count, and a space or a punctuation mark comes before a letter
// in the order of the Unicode root collation. The letters below are the accented ones the card titles print.
const PUNCTUATION = " _-,;:!?.'\"“”()[]{}@*/\\&#%";
const ACCENTED = "àáâãäåçèéêëìíîïñòóôõöùúûüýÿ";
const PLAIN = "aaaaaaceeeeiiiinooooouuuuyy";

function titleKey(title: string): string {
  let key = "";
  for (const char of title) {
    // The typographic apostrophe is the straight one here ("’Short’ Conversation" comes before "Wicked Master!" by its S); the tie break below still orders the two.
    const lower = char === "’" ? "'" : char.toLowerCase();
    const accent = ACCENTED.indexOf(lower);
    const plain = accent >= 0 ? PLAIN.charAt(accent) : lower;
    const punctuation = PUNCTUATION.indexOf(plain);
    key += punctuation >= 0 ? String.fromCharCode(1 + punctuation) : plain;
  }
  return key;
}

// Titles that differ only in case ("Lone-lands" of The Hobbit, "Lone-Lands" of Over Hill and Under Hill) put the lowercase one first, as the root collation does: the tie breaks on the text with its case swapped.
const swapCase = (text: string): string => text.replace(/[a-z]|[A-Z]/g, (char) => (char === char.toLowerCase() ? char.toUpperCase() : char.toLowerCase()));
/** Card titles in dictionary order (checked against the order `localeCompare` gives on every title in `data/`). */
export const compareTitles = (left: string, right: string): number => compareText(titleKey(left), titleKey(right)) || compareText(swapCase(left), swapCase(right));
