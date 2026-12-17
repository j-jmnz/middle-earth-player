import { eq, inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cards, packs } from "../../catalog/schema";
import { DECK_SECTIONS } from "./deck-sections";
import type { DeckContent } from "./status";

// A deck as RingsDB's own text export writes it (Download, Text file; the name line gains "Deck: "), so the player can paste it
// into RingsDB's Import
// (ringsdb.com/deck/import) or anywhere a decklist is read. The layout is RingsDB's `Export/plain.txt.twig`: the name, the packs
// it needs, then each type's heading with its number of titles and one `3x Name (Pack)` line a title, and a Sideboard heading
// before the side deck. RingsDB's text import reads each line's count, name and pack and skips the rest (DeckImporter,
// parseTextImport); "Sideboard" alone on its line starts the side deck.

/** What the text export needs of a card: its name and type, its pack's name and order, and how many copies the pack holds. */
export type ExportFace = {
  name: string;
  typeCode: string;
  packName: string;
  // The pack's place in release order: its cycle, then its place in the cycle.
  packOrder: readonly [number, number];
  // Copies of the card in one pack, for the Packs line's "(2)" when a deck needs two of a pack.
  quantity: number;
};

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// Here, not in store.ts beside deckFaces: store.ts has a web variant (store.canvaskit.ts) that must re-export every name it has.
/** The export facts for these codes, from the catalog: the card's first printing's pack (RingsDB's `card.pack`). */
export function exportFaces<TRun>(catalog: Db<TRun>, codes: Iterable<string>): Map<string, ExportFace> {
  const unique = [...new Set(codes)];
  if (unique.length === 0) return new Map();
  const rows = catalog
    .select({ code: cards.code, name: cards.name, typeCode: cards.typeCode, quantity: cards.quantity, packName: packs.name, cycle: packs.cyclePosition, position: packs.position })
    .from(cards)
    .innerJoin(packs, eq(packs.code, cards.packCode))
    .where(inArray(cards.code, unique))
    .all();
  return new Map(rows.map((row) => [row.code, { name: row.name, typeCode: row.typeCode, packName: row.packName, packOrder: [row.cycle, row.position] as const, quantity: row.quantity }]));
}

type Slot = { code: string; count: number; face: ExportFace };

// RingsDB writes the right single quote of a name as typed; its import reads it as a straight one, so the export writes that.
function line(slot: Slot): string {
  return `${slot.count}x ${slot.face.name.replace(/’/g, "'")} (${slot.face.packName})`;
}

// "From Core Set to The Wilds of Rhovanion (2)": the first and last pack the deck's cards come from, in release order, each with how
// many of it the deck needs when that is more than one (RingsDB's getIncludedPacks).
function packsLine(slots: readonly Slot[]): string {
  const needed = new Map<string, { order: readonly [number, number]; nb: number }>();
  for (const slot of slots) {
    const nb = slot.face.quantity > 0 ? Math.ceil(slot.count / slot.face.quantity) : 0;
    const held = needed.get(slot.face.packName);
    if (!held) needed.set(slot.face.packName, { order: slot.face.packOrder, nb });
    else if (held.nb < nb) held.nb = nb;
  }
  const sorted = [...needed.entries()].sort(([, a], [, b]) => a.order[0] - b.order[0] || a.order[1] - b.order[1]);
  const named = ([name, pack]: (typeof sorted)[number]) => (pack.nb > 1 ? `${name} (${pack.nb})` : name);
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) return "Packs: ";
  return sorted.length > 1 ? `Packs: From ${named(first)} to ${named(last)}` : `Packs: ${named(first)}`;
}

/**
 * The deck as RingsDB's text export. A card the catalog does not know, or of a type RingsDB does not list, is left out, as RingsDB
 * leaves it out. The side deck follows a Sideboard heading, by type in the same order.
 */
export function deckExportText(deck: DeckContent, faces: ReadonlyMap<string, ExportFace>): string {
  const slotsOf = (entries: readonly { code: string; count: number }[]): Slot[] =>
    entries.flatMap((entry) => {
      const face = faces.get(entry.code);
      return face && entry.count > 0 ? [{ code: entry.code, count: entry.count, face }] : [];
    });
  const main = slotsOf([...deck.heroes.map((code) => ({ code, count: 1 })), ...deck.cards]);
  const side = slotsOf(deck.side ?? []);
  const ofType = (slots: readonly Slot[], type: string) => slots.filter((slot) => slot.face.typeCode === type);

  // "Deck: " before the name: RingsDB's import reads every line as a card, so a deck named after one ("Glorfindel") or with a
  // count in its name ("Dwarves 2x") would add a card; no card's name starts with "Deck: ".
  const out: string[] = [`Deck: ${deck.name.trim()}`, "", packsLine(main), "", ""];
  // RingsDB's sections in its order (deck-sections.ts); one not `always` is written only when the deck holds a card of it.
  for (const section of DECK_SECTIONS) {
    const slots = ofType(main, section.type);
    if (!section.always && slots.length === 0) continue;
    out.push(`${section.title} (${slots.length})`, "", ...slots.map(line), "");
  }
  const sideLines = DECK_SECTIONS.flatMap((section) => ofType(side, section.type).map(line));
  if (sideLines.length > 0) out.push("Sideboard", "", ...sideLines, "");
  return `${out.join("\n").trimEnd()}\n`;
}
