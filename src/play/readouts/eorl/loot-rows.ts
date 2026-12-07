// Rules: alep.loot-piles (data/rules/entries.json); ledger lines 300048:A:2, 300086:B:2, 300087:B:2 (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Table). The row of a card in a loot pile in a pick: the card, the card whose pile it lies in and, two-handed,
// whose card it is, so two copies of one name in two players' piles read apart ("Gandalf's Staff · in Pillaging Swordsman's pile · Player 2's card"). Pure.
import type { ScenarioState } from "../../../rules/core/state.ts";
import { ownerWords } from "../../words/owner.ts";
import type { SheetNames } from "../../choice/sheet-types.ts";

/** The row of a loot-pile card, or undefined for any other row. */
export function lootLabel(game: ScenarioState, names: SheetNames, id: string): string | undefined {
  const card = game.cards[id];
  if (card?.loot !== true || card.host == null) return undefined;
  const owner = ownerWords(game.seatCount, card.owner);
  return `${names.card(id)} · in ${names.card(card.host)}'s loot pile${game.seatCount > 1 && owner != null ? ` · ${owner} card` : ""}`;
}
