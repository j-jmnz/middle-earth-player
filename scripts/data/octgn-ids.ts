// RingsDB's OCTGN ids (a card's `octgnid` and each printing's) to card codes: the DragnCards pre-built decks name their cards by them
// (prebuilt-decks.ts), and data/decks/octgn.json holds the player cards' ids for the deck file import (src/screens/deck/import-file.ts;
// docs/brief.md, Deck import from a file).
import type { Card } from "../../src/catalog/card-facts.ts";
import { motkAllyCode } from "../../src/screens/groups/motk.ts";
import { DECK_TYPES } from "../../src/screens/deck/deck-sections.ts";
import type { RawData } from "./normalize/load-raw.ts";

/**
 * Every id, lowercased, to the code it names. RingsDB gives a Messenger of the King hero (motk.ts) the id of the ally it stands for, so the
 * ally keeps the id: the deck file reader picks the hero by its tagged name.
 */
export function octgnIds(raw: RawData): Map<string, string> {
  const out = new Map<string, string>();
  const take = (id: string | undefined | null, code: string): void => {
    if (!id) return;
    const key = id.toLowerCase();
    const held = out.get(key);
    if (held === undefined || (motkAllyCode(held) !== null && motkAllyCode(code) === null)) out.set(key, code);
  };
  for (const list of raw.ringsdb.values()) {
    for (const card of list) {
      take(card.octgnid, card.code);
      for (const printing of card.packs ?? []) take(printing.octgnid, card.code);
    }
  }
  return out;
}

/** The ids of the cards a RingsDB deck lists, sorted by id, so data/decks/octgn.json changes only when an id does. */
export function playerOctgnIds(raw: RawData, cards: readonly Card[]): Record<string, string> {
  const types = new Set(DECK_TYPES);
  const player = new Set(cards.filter((card) => types.has(card.type)).map((card) => card.code));
  const kept = [...octgnIds(raw)].filter(([, code]) => player.has(code));
  return Object.fromEntries(kept.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
