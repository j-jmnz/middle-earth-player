// The list of the Feats screen's first level (docs/design-system-feats.md, Feats screen, Search, Wide screens): a FlashList of the search results, family headings over lines of cells fitted to its column
// (use-feat-grid.ts), with what shows when there is no result in its empty slot (the Cabinet, the achievements or the line that nothing matches). A phone draws it under the part control and the search field;
// an expanded window draws it as the right pane while a query or the Achievements part holds it.
import { FlashList } from "@shopify/flash-list";
import type { ReactNode } from "react";
import { View } from "react-native";

import { READABLE } from "../../ui/size-class";
import { resultItems, type ResultGroup, type GridItem } from "./cabinet";
import { CellLine, FamilyHead } from "./cells";
import type { FeatsRead } from "./use-feats";
import { useFeatGrid } from "./use-feat-grid";

/** The results of `groups` (none while no query holds the field), under `header`, with `empty` when there are none. `extra` is what else the list's rows or slots read, so they draw again when it changes. */
export function FeatsList({ groups, feats, header, empty, extra, cap = READABLE }: { groups: readonly ResultGroup[]; feats: FeatsRead; header?: ReactNode; empty: ReactNode; extra: unknown; cap?: number }) {
  const grid = useFeatGrid(cap);
  const items = resultItems(groups, grid.fit.columns);
  const renderItem = ({ item }: { item: GridItem }) =>
    item.type === "head" ? <FamilyHead tier={item.tier} /> : <CellLine cells={item.cells} progress={feats.data.progress} fit={grid.fit} onOpen={(cell) => feats.open(cell.feat)} />;
  return (
    <View className="min-h-0 flex-1" testID="feats-list" onLayout={grid.onLayout}>
      <FlashList
        data={items}
        extraData={{ data: feats.data, extra, fit: grid.fit }}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.type}
        style={{ flex: 1 }}
        contentContainerStyle={grid.contentContainerStyle}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={header == null ? undefined : <View>{header}</View>}
        ListFooterComponent={<View className="pb-safe" />}
        ListEmptyComponent={items.length === 0 ? <View>{empty}</View> : null}
        renderItem={renderItem}
      />
    </View>
  );
}
