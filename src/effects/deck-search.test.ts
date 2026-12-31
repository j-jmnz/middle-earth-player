// Rules: rr.search (data/rules/entries.json). A pick or an Each from a player's deck is told as a search (src/rules/families/deck/search.ts) unless its record says
// `noSearch`: this holds each record to its printed lines, so a new record that only looks at or reveals cards does not say that it searched.
// That each record that searches ends with a step is checked by running it (src/play/store/log/search-records.test.ts).
import { describe, expect, it } from "vitest";

import { loadCards } from "../../scripts/data/load-cards.ts";
import { loadLedger, printedLine } from "../../scripts/data/printed/ledger.ts";
import { EFFECTS } from "./index.ts";

const ledger = loadLedger();
// A card with no ledger entry is read from its front text in data/cards.
const front = new Map(loadCards().map((card) => [card.code, card.text ?? ""]));
// The front text of a double-sided card holds both sides: a line of side A reads the part before side B.
const textOf = (code: string, line: string): string => (front.get(code) ?? "").split("<b>Side B</b>")[line.split(":")[1] === "B" ? 1 : 0] ?? "";
const LOOKS = /look at|reveal the top|bottom card of your deck/i;

/** Every pick of a deck in a value of a record, the ones of the cards already looked at left out. */
function deckPicks(value: unknown): { noSearch?: true }[] {
  if (Array.isArray(value)) return value.flatMap(deckPicks);
  if (value == null || typeof value !== "object") return [];
  const record = value as { verb?: string; pick?: { from?: string; looked?: boolean; noSearch?: true } };
  const own = (record.verb === "Pick" || record.verb === "Each" || record.verb === "PlayFrom") && record.pick?.from === "deck" && record.pick.looked !== true ? [record.pick] : [];
  return [...own, ...Object.values(record).flatMap(deckPicks)];
}

describe("the records that pick from a deck", () => {
  it("say noSearch exactly where the printed lines search nothing", () => {
    const wrong = EFFECTS.filter((effect) => {
      const picks = deckPicks(effect.instructions);
      if (picks.length === 0) return false;
      const text = effect.lines.map((line) => printedLine(ledger, line) ?? textOf(effect.cardCode, line)).join(" ");
      const looks = !/search/i.test(text) && LOOKS.test(text);
      return picks.some((pick) => (pick.noSearch === true) !== looks);
    }).map((effect) => effect.id);
    expect(wrong).toEqual([]);
  });
});
