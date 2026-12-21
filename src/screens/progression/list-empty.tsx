// What the Decks tab shows for a progression's deck list with no deck (docs/design-system.md, Progression): a line that names the progression, the Core Set decks to add and Build a new deck.
import { useMemo } from "react";
import { View } from "react-native";

import { capWidth } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { useProgressions } from "../data/progression-store";
import { deckFaces } from "../deck/store";
import { BodyText } from "../kit/chrome";
import { addCoreDeck, coreDecks } from "./core-decks";
import { DeckOffers } from "./deck-offers";

/** The progression a deck list belongs to, or undefined for the player's own lists. */
export function useListProgression(list: string | null): { id: string; name: string } | undefined {
  const progressions = useProgressions();
  return list === null ? undefined : progressions.find((item) => item.deckList === list);
}

/** `onAdded` reads the decks again; `onBuild` starts a new deck, which goes into the open list. */
export function ProgressionListEmpty({ list, name, onAdded, onBuild }: { list: string; name: string; onAdded: () => void; onBuild: () => void }) {
  const w = useWords();
  const { catalog, user } = useDatabases();
  const { size, s } = useSizeClass();
  // A row keeps the reading column: its words and its chevron are not a window apart.
  const cap = capWidth(size, "readable", s);
  const offers = coreDecks();
  const faces = useMemo(() => deckFaces(catalog, coreDecks().flatMap((deck) => deck.heroes)), [catalog]);
  return (
    <View className="mt-4" testID="decks-list-empty" style={cap == null ? undefined : { width: "100%", maxWidth: cap }}>
      <BodyText tone="muted" className="mb-2">
        {w.progNoDeckYet({ name })}
      </BodyText>
      <DeckOffers
        offers={offers}
        faces={faces}
        testIDPrefix="decks-progression"
        onAdd={(deck) => {
          addCoreDeck(user, deck, list);
          onAdded();
        }}
        onBuild={onBuild}
      />
    </View>
  );
}
