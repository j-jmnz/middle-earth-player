// The pre-built decks as a grid beside the import form (docs/design-system.md, Deck import): as many columns of a row as the width
// holds, under the group headings, which stay at the top while their decks scroll under them.
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import type { PrebuiltDeck } from "../../catalog/prebuilt-deck";
import { columnsFor } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { Section } from "../kit/chrome";
import type { PrebuiltRow } from "./import";

/** The narrowest a deck's row gets and the space between two, in logical points. */
const ROW = 240;
const GAP = 8;

type Group = { title: string; decks: PrebuiltDeck[] };

function groupsOf(rows: readonly PrebuiltRow[]): Group[] {
  const groups: Group[] = [];
  for (const row of rows) {
    if (row.kind === "group") groups.push({ title: row.title, decks: [] });
    else groups.at(-1)?.decks.push(row.deck);
  }
  return groups;
}

export function PrebuiltGrid({ rows, width, deckRow }: { rows: readonly PrebuiltRow[]; width: number; deckRow: (deck: PrebuiltDeck) => ReactNode }) {
  const s = useUiScale();
  const count = columnsFor(width, ROW, GAP, s);
  const tile = Math.floor((width - (count - 1) * GAP * s) / count);
  const groups = groupsOf(rows);
  return (
    <ScrollView testID="deck-import-grid" style={{ width }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" stickyHeaderIndices={groups.map((_, at) => 2 * at)}>
      {groups.flatMap((group) => [
        // The heading stays over the rows as they scroll under it, so it has a band of the ground's colour.
        <View key={`head-${group.title}`} accessibilityRole="header" className="pb-1 pt-3">
          <View className="rounded-item bg-night px-3">
            <Section title={group.title} />
          </View>
        </View>,
        <View key={group.title} className="flex-row flex-wrap" style={{ columnGap: GAP * s }}>
          {group.decks.map((deck) => (
            <View key={deck.id} style={{ width: tile }}>
              {deckRow(deck)}
            </View>
          ))}
        </View>,
      ])}
      <View className="pb-safe" />
    </ScrollView>
  );
}
