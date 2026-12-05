// Resolves the card references of the rulings items to card codes of data/cards. The page names a card by its title and a set
// abbreviation with the card's number ("Dwarf Pipe [TH 7/DoD 30]"); no table of its abbreviations is kept by hand:
//   1. the title before the bracket is a card that has a printing with one of the numbers;
//   2. the abbreviations learned from step 1 (which packs each one names, most named first) find the card by pack and number, for a title the text
//      bends ("Pippin's [TBR 4]", a quest stage's "1A");
//   3. the title alone, when one card has it.
// A reference none of them resolves is kept as text (`unresolved`), so the index says what it could not place.
import type { CardRef, RulingItem } from "./parse.ts";
import { refsIn } from "./parse.ts";

export type RulingCard = { code: string; name: string; printings: readonly { pack: string; number: number | null }[] };
export type ResolvedItem = { cards: string[]; unresolved: string[] };

/** A title as the page and the card data both spell it: lower case, no accents, no apostrophes, single spaces. */
export function plainName(name: string): string {
  return name.normalize("NFKD").replace(/['’‘]/g, "").replace(/[^\x20-\x7e]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// The cards whose title ends the words before the bracket, longest title first.
function titled(before: string, byName: ReadonlyMap<string, readonly RulingCard[]>, keep: (card: RulingCard) => boolean): RulingCard[] {
  const words = plainName(before).split(" ");
  for (let count = Math.min(8, words.length); count > 0; count -= 1) {
    const found = (byName.get(words.slice(-count).join(" ")) ?? []).filter(keep);
    if (found.length > 0) return found;
  }
  return [];
}

export function resolveItems(items: readonly RulingItem[], cards: readonly RulingCard[]): Map<string, ResolvedItem> {
  const byName = new Map<string, RulingCard[]>();
  for (const card of cards) byName.set(plainName(card.name), [...(byName.get(plainName(card.name)) ?? []), card]);
  const hasNumber = (card: RulingCard, ref: CardRef) => card.printings.some((printing) => ref.parts.some((part) => part.number === printing.number));
  const refs = items.map((item) => ({ id: item.id, refs: refsIn(item.text) }));

  // Step 1, and what it teaches: the packs each abbreviation names.
  const packsOf = new Map<string, Map<string, number>>();
  const first = new Map<CardRef, RulingCard[]>();
  for (const { refs: list } of refs) {
    for (const ref of list) {
      const found = titled(ref.before, byName, (card) => hasNumber(card, ref));
      if (found.length === 0) continue;
      first.set(ref, found);
      for (const part of ref.parts) {
        for (const card of found) {
          for (const printing of card.printings) {
            if (printing.number !== part.number) continue;
            const packs = packsOf.get(part.set) ?? new Map<string, number>();
            packs.set(printing.pack, (packs.get(printing.pack) ?? 0) + 1);
            packsOf.set(part.set, packs);
          }
        }
      }
    }
  }
  // The packs an abbreviation names, the most named first: a reprint that shares a number with another card (a starter deck) is
  // named less often than the pack the abbreviation stands for, so the first pack that holds the number is the card's.
  const ranked = (set: string): string[] => [...(packsOf.get(set) ?? [])].filter(([, count]) => count >= 2).sort(([, a], [, b]) => b - a).map(([pack]) => pack);
  const byPackNumber = (ref: CardRef): RulingCard[] => {
    for (const part of ref.parts) {
      for (const pack of ranked(part.set)) {
        const found = cards.filter((card) => card.printings.some((printing) => printing.number === part.number && printing.pack === pack));
        if (found.length > 0) return found;
      }
    }
    return [];
  };

  const resolved = new Map<string, ResolvedItem>();
  for (const { id, refs: list } of refs) {
    const codes = new Set<string>();
    const unresolved: string[] = [];
    for (const ref of list) {
      let found = first.get(ref) ?? byPackNumber(ref);
      if (found.length === 0) {
        const named = titled(ref.before, byName, () => true);
        if (named.length === 1) found = named;
      }
      if (found.length === 0) unresolved.push(ref.ref);
      for (const card of found) codes.add(card.code);
    }
    resolved.set(id, { cards: [...codes].sort(), unresolved: [...new Set(unresolved)] });
  }
  return resolved;
}
