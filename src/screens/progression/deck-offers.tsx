// The ways a progression gets a deck, wherever its decks are chosen (docs/design-system.md, Progression): the Core Set decks its list does not hold yet, each copied into the list by a tap, and Build a new deck.
// The rows go two across where the caller's pane holds two (`two`).
import { useShownName } from "../../play/cards/spanish/card-names";
import { View } from "react-native";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { useWords } from "../../ui/words";
import { DeckRow, heroFace, type HeroFace } from "../art/hero-tile";
import { Label, ListRow } from "../kit/chrome";

const READY = { ready: true, text: "" } as const;

export function DeckOffers({
  offers,
  faces,
  testIDPrefix,
  picker = false,
  two = false,
  onAdd,
  onBuild,
}: {
  offers: readonly PrebuiltDeck[];
  faces: ReadonlyMap<string, HeroFace>;
  testIDPrefix: string;
  // In a seat's picker a Core Set deck is a radio like the decks above it; elsewhere it is a button.
  picker?: boolean;
  two?: boolean;
  onAdd: (deck: PrebuiltDeck) => void;
  onBuild: () => void;
}) {
  const w = useWords();
  const shown = useShownName();
  // Outside a picker a tap adds the deck to the list and opens nothing, so the heading says so.
  const heading = picker ? w.progCoreDecks : w.progAddCoreDeck;
  return (
    <View testID={`${testIDPrefix}-offers`}>
      {offers.length > 0 ? (
        <>
          <Label tone="muted" className="mb-2 mt-1">
            {heading}
          </Label>
          <View className="flex-row flex-wrap justify-between">
            {offers.map((deck) => (
              <View key={deck.id} style={{ width: two ? "49%" : "100%" }}>
                <DeckRow
                  testID={`${testIDPrefix}-core-${deck.id}`}
                  name={deck.name.replace(/ Deck$/, "")}
                  heroes={deck.heroes.map((code) => heroFace(faces, code))}
                  detail={heading}
                  note={deck.heroes.map((code) => shown(code, heroFace(faces, code).name)).join(", ")}
                  status={READY}
                  {...(picker ? { selected: false } : {})}
                  onPress={() => onAdd(deck)}
                />
              </View>
            ))}
          </View>
        </>
      ) : null}
      <ListRow testID={`${testIDPrefix}-build`} label={w.progBuildNewDeck} onPress={onBuild} />
    </View>
  );
}
