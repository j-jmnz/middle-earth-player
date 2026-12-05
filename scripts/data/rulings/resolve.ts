// Resolves the card references of the rulings items to card codes of data/cards. The page names a card by its title and a set
// abbreviation with the card's number ("Dwarf Pipe [TH 7/DoD 30]"); no table of its abbreviations is kept by hand. The title decides:
//   1. the title that ends the words before the bracket, when one card has it, whatever number the page prints;
//   2. when several cards have that title (the Core and the Lost Realm Aragorn), the one whose printing has the number in a pack
//      the abbreviation names. Which packs an abbreviation names is learned from step 1, and the pack it names most often wins;
//   3. with no title before the bracket ("Spirit Frodo [SoM 25]"), the card with that number in a pack the abbreviation names,
//      only when its title shares a word with the words before the bracket.
// A reference none of them places is kept as text (`unresolved`), so the index says what it could not place and links no card on a guess.
import type { CardRef, RulingItem } from "./parse.ts";
import { refsIn } from "./parse.ts";

export type RulingCard = { code: string; name: string; printings: readonly { pack: string; number: number | null }[] };
export type ResolvedItem = { cards: string[]; unresolved: string[] };

/** A title as the page and the card data both spell it: lower case, no accents, no apostrophes, single spaces. */
export function plainName(name: string): string {
  return name.normalize("NFKD").replace(/['’‘]/g, "").replace(/\s+/g, " ").replace(/[^\x20-\x7e]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// The words before the bracket as a title may end them: as written, without a quest stage's "1A", and without a possessive's s ("Rider of the Mark's").
function endings(before: string): string[][] {
  const words = plainName(before).split(" ").filter((word) => word !== "");
  const staged = /^\d[ab]$/.test(words.at(-1) ?? "") ? words.slice(0, -1) : words;
  const last = staged.at(-1) ?? "";
  return [staged, ...(last.length > 2 && last.endsWith("s") ? [[...staged.slice(0, -1), last.slice(0, -1)]] : [])];
}

// The cards whose title ends the words before the bracket, longest title first.
function titled(before: string, byName: ReadonlyMap<string, readonly RulingCard[]>): readonly RulingCard[] {
  const forms = endings(before);
  for (let count = 8; count > 0; count -= 1) {
    for (const words of forms) {
      if (count > words.length) continue;
      const found = byName.get(words.slice(-count).join(" "));
      if (found) return found;
    }
  }
  return [];
}

export function resolveItems(items: readonly RulingItem[], cards: readonly RulingCard[]): Map<string, ResolvedItem> {
  const byName = new Map<string, RulingCard[]>();
  for (const card of cards) byName.set(plainName(card.name), [...(byName.get(plainName(card.name)) ?? []), card]);
  const refs = items.map((item) => ({ id: item.id, refs: refsIn(item.text) }));

  // What step 1 teaches: how often each abbreviation names each pack. A reprint that kept its first number teaches its pack too, but
  // less often than the pack the abbreviation stands for, and the most named pack wins.
  const packsOf = new Map<string, Map<string, number>>();
  for (const { refs: list } of refs) {
    for (const ref of list) {
      const found = titled(ref.before, byName);
      const [only] = found;
      if (found.length !== 1 || !only) continue;
      for (const part of ref.parts) {
        for (const printing of only.printings) {
          if (printing.number !== part.number) continue;
          const packs = packsOf.get(part.set) ?? new Map<string, number>();
          packs.set(printing.pack, (packs.get(printing.pack) ?? 0) + 1);
          packsOf.set(part.set, packs);
        }
      }
    }
  }
  // How well a card agrees with a reference: the most often its abbreviation names a pack in which the card has the number (0: no agreement).
  const agreement = (card: RulingCard, ref: CardRef): number =>
    Math.max(0, ...ref.parts.flatMap((part) => card.printings.filter((printing) => printing.number === part.number).map((printing) => packsOf.get(part.set)?.get(printing.pack) ?? 0)));
  const best = (among: readonly RulingCard[], ref: CardRef): RulingCard[] => {
    const most = Math.max(0, ...among.map((card) => agreement(card, ref)));
    return most === 0 ? [] : among.filter((card) => agreement(card, ref) === most);
  };
  const sharesWord = (card: RulingCard, before: string): boolean => {
    const near = new Set(plainName(before).split(" ").slice(-6));
    return plainName(card.name).split(" ").some((word) => word.length > 3 && (near.has(word) || near.has(`${word}s`)));
  };

  const resolved = new Map<string, ResolvedItem>();
  for (const { id, refs: list } of refs) {
    const codes = new Set<string>();
    const unresolved: string[] = [];
    for (const ref of list) {
      const named = titled(ref.before, byName);
      let found: readonly RulingCard[];
      if (named.length === 1) found = named;
      else if (named.length > 1) found = best(named, ref);
      else {
        const guessed = best(cards, ref).filter((card) => sharesWord(card, ref.before));
        found = new Set(guessed.map((card) => plainName(card.name))).size === 1 ? guessed : [];
      }
      if (found.length === 0) unresolved.push(ref.ref);
      for (const card of found) codes.add(card.code);
    }
    resolved.set(id, { cards: [...codes].sort(), unresolved: [...new Set(unresolved)] });
  }
  return resolved;
}
