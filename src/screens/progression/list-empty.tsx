// What the Decks tab shows for a progression's deck list with no deck (docs/design-system.md, Progression): a line that names the progression, the ready decks to add and Build a new deck.
import { useMemo } from "react";
import { View } from "react-native";

import { capWidth } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { progressionCollectionId } from "../../campaign/progression/pool";
import { useNotOwned } from "../collection/store";
import { useDatabases } from "../data/databases";
import { useProgressions } from "../data/progression-store";
import { deckFaces } from "../deck/store";
import { BodyText } from "../kit/chrome";
import { addReadyDeck, readyDecks } from "./ready-decks";
import { DeckOffers } from "./deck-offers";

/** The progression a deck list belongs to, or undefined for the player's own lists. */
export function useListProgression(list: string | null): { id: string; name: string } | undefined {
  const progressions = useProgressions();
  return list === null ? undefined : progressions.find((item) => item.deckList === list);
}

/** `id` is the progression's. `onAdded` reads the decks again; `onBuild` starts a new deck, which goes into the open list. */
export function ProgressionListEmpty({ id, list, name, onAdded, onBuild }: { id: string; list: string; name: string; onAdded: () => void; onBuild: () => void }) {
  const w = useWords();
  const { catalog, user } = useDatabases();
  const { size, s } = useSizeClass();
  // A row keeps the reading column: its words and its chevron are not a window apart.
  const cap = capWidth(size, "readable", s);
  // The progression's collection says which packs its pool does not hold.
  const notOwned = useNotOwned(progressionCollectionId(id));
  const offers = useMemo(() => readyDecks({ has: (pack) => !notOwned.includes(pack) }), [notOwned]);
  const faces = useMemo(() => deckFaces(catalog, offers.flatMap((deck) => deck.heroes)), [catalog, offers]);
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
          addReadyDeck(user, deck, list);
          onAdded();
        }}
        onBuild={onBuild}
      />
    </View>
  );
}
