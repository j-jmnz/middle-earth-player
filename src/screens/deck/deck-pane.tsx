// The supporting pane of the Decks hub in a large window (docs/design-system.md, Decks): the selected deck at a glance (its heroes'
// fan, name, threat and cost curve, and what it still lacks) and Edit deck, which opens the editor. With nothing selected it says how
// to fill it. It reads only what the list already read; it changes nothing.
import { ScrollView, View } from "react-native";

import { useWords } from "../../ui/words";
import { useUiScale } from "../../ui/ui-scale";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { heroFace, Readiness } from "../art/hero-tile";
import { BodyText, Panel, PrimaryButton } from "../kit/chrome";
import { SHADOW_ROOM } from "../kit/chrome-frame";
import { DeckGlance } from "./glance";
import { deckCountLine, notAppliedLine, startingThreat, type DeckFace, type DeckReadiness } from "./status";
import { isStarterDeck, type SavedDeck } from "./store";

export function DeckPane({
  deck,
  faces,
  inactive,
  readiness,
  minimum,
  onPreview,
  onEdit,
}: {
  deck: SavedDeck | null;
  faces: ReadonlyMap<string, DeckFace>;
  // The codes whose text the app does not apply (notAppliedIn).
  inactive: ReadonlySet<string>;
  readiness: DeckReadiness | undefined;
  minimum: number;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
  onEdit: (deck: SavedDeck) => void;
}) {
  const w = useWords();
  const s = useUiScale();
  return (
    <ScrollView testID="deck-pane" className="min-h-0 flex-1" showsVerticalScrollIndicator={false} style={{ marginHorizontal: -SHADOW_ROOM * s }} contentContainerStyle={{ paddingHorizontal: SHADOW_ROOM * s, paddingTop: 8 * s, paddingBottom: 32 * s }}>
      <Panel padded={false}>
        {deck ? (
          <View style={{ padding: 16 * s, gap: 12 * s }}>
            <DeckGlance
              heroes={deck.heroes.map((code) => heroFace(faces, code))}
              cards={deck.cards}
              faces={faces}
              name={deck.name}
              ready={readiness?.ready ?? false}
              minimum={minimum}
              threat={startingThreat(deck.heroes, faces)}
              countLine={deckCountLine(deck, faces, minimum, w)}
              notApplied={notAppliedLine(deck, inactive, w)}
              droppedNote={null}
              starterNote={isStarterDeck(deck.id) ? w.dkStarterNote : null}
              notOwnedNote={null}
              later={null}
              onlyUpTo={null}
              casualHint={false}
              top={0}
              headRoom={0}
              side={{ paddingLeft: 0, paddingRight: 0 }}
              onPreview={onPreview}
            />
            {readiness ? <Readiness testID="deck-pane-status" status={readiness} lines={2} /> : null}
            <PrimaryButton testID="deck-pane-edit" label={w.progEditDeck} onPress={() => onEdit(deck)} />
          </View>
        ) : (
          <View style={{ padding: 16 * s }}>
            <BodyText testID="deck-pane-empty" tone="muted">
              {w.dkPaneEmpty}
            </BodyText>
          </View>
        )}
      </Panel>
    </ScrollView>
  );
}
