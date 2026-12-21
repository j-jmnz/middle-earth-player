// The deck's button beside the pool while adding (docs/design-system.md, Deck builder): the list mark and the receiving pile's count,
// which shows and hides the deck's card list. Adding to the deck it counts the deck against its size ("12 / 50", or "47" for a printed
// list); adding to the side deck it counts the side deck ("9 / 14" while the deck's contract builds a loot deck from it). Open, it takes
// the accent edge, not the fill: the fill is Save deck's.
import { useMemo } from "react";

import { SecondaryButton } from "../kit/chrome";
import { ListMark } from "../kit/chrome-marks";
import { lootCodes } from "../../catalog/loot";
import { useDatabases } from "../data/databases";
import { poolOf } from "../pool/cache";
import { useDeckDraft } from "./draft";
import { deckMinimum, useCasualDecks } from "./minimum";
import { cardCopies, deckButtonCount, deckCardCount, deckLootRule, sideDeckLine } from "./status";
import { useWords } from "../../ui/words";

export function DeckListButton({ testID, open, onPress }: { testID: string; open: boolean; onPress: () => void }) {
  const w = useWords();
  const heroes = useDeckDraft((current) => current.heroes);
  const cards = useDeckDraft((current) => current.cards);
  const sideCards = useDeckDraft((current) => current.side);
  const side = useDeckDraft((current) => current.target === "side");
  const minimum = deckMinimum({ heroes, cards }, useCasualDecks());
  const { catalog } = useDatabases();
  const { everyByCode } = poolOf(catalog);
  // With The Burglar's Turn in the deck, the side deck counts its loot against the loot deck's size (src/catalog/loot.ts).
  const loot = useMemo(() => deckLootRule(cards), [cards]);
  const action = open ? w.dkHideDeck : w.dkShowDeck;
  let label: string;
  let spoken: string;
  if (side) {
    const count = cardCopies(sideCards);
    const found = loot ? lootCodes(loot, sideCards, everyByCode).length : 0;
    label = loot ? deckButtonCount(found, loot.size) : String(count);
    spoken = w.a11ySideDeckCount({ action, line: sideDeckLine(count, loot ? { found, size: loot.size } : null, w) });
  } else {
    const count = deckCardCount(cards, everyByCode);
    label = deckButtonCount(count, minimum);
    spoken = w.a11yDeckCount({ action, count, minimum });
  }
  return (
    <SecondaryButton
      testID={testID}
      label={label}
      accessibilityLabel={spoken}
      expanded={open}
      edged={open}
      leading={(color) => <ListMark color={color} size={14} />}
      onPress={onPress}
    />
  );
}
