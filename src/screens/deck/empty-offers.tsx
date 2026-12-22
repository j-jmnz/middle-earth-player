// What the Decks tab offers under "No decks yet" outside compact (docs/design-system.md, Decks): the Core Set's four decks, each copied
// by a tap, Build a new deck, and a way to every pre-built deck. A phone keeps the line alone.
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";

import { READABLE } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { TextButton } from "../kit/chrome";
import { coreDecks } from "../progression/ready-decks";
import { DeckOffers } from "../progression/deck-offers";
import { deckFaces, writeDeck } from "./store";

/** `onAdded` reads the decks again; `onBuild` starts a new deck. */
export function EmptyDeckOffers({ onAdded, onBuild }: { onAdded: () => void; onBuild: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const router = useRouter();
  const { catalog, user } = useDatabases();
  const faces = useMemo(() => deckFaces(catalog, coreDecks().flatMap((deck) => deck.heroes)), [catalog]);
  return (
    <View className="mt-4 items-start" style={{ width: "100%", maxWidth: READABLE * s }}>
      <View className="self-stretch">
        <DeckOffers
          offers={coreDecks()}
          faces={faces}
          testIDPrefix="decks-empty"
          two
          onAdd={(deck) => {
            writeDeck(user, { id: null, name: deck.name, heroes: deck.heroes, cards: deck.cards, side: deck.sideboard });
            onAdded();
          }}
          onBuild={onBuild}
        />
      </View>
      <View className="-ml-3 mt-1">
        <TextButton testID="decks-empty-all" label={w.dkAllPrebuilt} tone="accent" onPress={() => router.push("/deck-import")} />
      </View>
    </View>
  );
}
