// The ways a progression gets a deck, wherever its decks are chosen (docs/design-system.md, Progression): the ready decks its list does not hold yet (the Starter Decks and
// the Core Set's, each kind under its heading), each copied into the list by a tap, and Build a new deck.
// The rows go two across where the caller's pane holds two (`two`).
import { View } from "react-native";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { useWords } from "../../ui/words";
import { DeckRow, heroFace, type HeroFace } from "../art/hero-tile";
import { Label, ListRow } from "../kit/chrome";
import { STARTER_DECKS } from "./ready-decks";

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
  // In a seat's picker a ready deck is a radio like the decks above it; elsewhere it is a button.
  picker?: boolean;
  two?: boolean;
  onAdd: (deck: PrebuiltDeck) => void;
  onBuild: () => void;
}) {
  const w = useWords();
  const starters = offers.filter((deck) => deck.group === STARTER_DECKS);
  // Outside a picker a tap adds the deck to the list and opens nothing, so the heading says so.
  const kinds = [
    { kind: "starter", heading: picker ? w.coHeadStarters : w.progAddStarterDeck, decks: starters },
    { kind: "core", heading: picker ? w.progCoreDecks : w.progAddCoreDeck, decks: offers.filter((deck) => deck.group !== STARTER_DECKS) },
  ].filter((one) => one.decks.length > 0);
  return (
    <View testID={`${testIDPrefix}-offers`}>
      {kinds.map(({ kind, heading, decks }) => (
        <View key={kind}>
          <Label tone="muted" className="mb-2 mt-3">
            {heading}
          </Label>
          <View className="flex-row flex-wrap justify-between">
            {decks.map((deck) => (
              <View key={deck.id} style={{ width: two ? "49%" : "100%" }}>
                <DeckRow
                  testID={`${testIDPrefix}-${kind}-${deck.id}`}
                  name={deck.name.replace(/ Deck$/, "")}
                  heroes={deck.heroes.map((code) => heroFace(faces, code))}
                  detail={heading}
                  note={deck.heroes.map((code) => heroFace(faces, code).name).join(", ")}
                  status={READY}
                  {...(picker ? { selected: false } : {})}
                  onPress={() => onAdd(deck)}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
      <ListRow testID={`${testIDPrefix}-build`} label={w.progBuildNewDeck} onPress={onBuild} />
    </View>
  );
}
