// The ways a progression gets a deck, wherever its decks are chosen (docs/design-system.md, Progression): the Core Set decks its list does not hold yet, each copied into the list by a tap, and Build a new deck.
// The rows go two across where the pane is wide enough for two.
import { View } from "react-native";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { DeckRow, heroFace, type HeroFace } from "../art/hero-tile";
import { Label, ListRow } from "../kit/chrome";

const READY = { ready: true, text: "" } as const;
// Two rows fit side by side from twice this width.
const ROW_BASIS = 220;

export function DeckOffers({
  offers,
  faces,
  testIDPrefix,
  picker = false,
  onAdd,
  onBuild,
}: {
  offers: readonly PrebuiltDeck[];
  faces: ReadonlyMap<string, HeroFace>;
  testIDPrefix: string;
  // In a seat's picker a Core Set deck is a radio like the decks above it; elsewhere it is a button.
  picker?: boolean;
  onAdd: (deck: PrebuiltDeck) => void;
  onBuild: () => void;
}) {
  const w = useWords();
  const s = useUiScale();
  return (
    <View testID={`${testIDPrefix}-offers`}>
      {offers.length > 0 ? (
        <>
          <Label tone="muted" className="mb-2 mt-1">
            {w.progCoreDecks}
          </Label>
          <View className="flex-row flex-wrap" style={{ columnGap: 8 * s }}>
            {offers.map((deck) => (
              <View key={deck.id} style={{ flexGrow: 1, flexBasis: ROW_BASIS * s }}>
                <DeckRow
                  testID={`${testIDPrefix}-core-${deck.id}`}
                  name={deck.name.replace(/ Deck$/, "")}
                  heroes={deck.heroes.map((code) => heroFace(faces, code))}
                  detail={w.progCoreDecks}
                  note={deck.heroes.map((code) => heroFace(faces, code).name).join(", ")}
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
