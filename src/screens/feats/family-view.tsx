// A family's page, the second level of the Feats screen (docs/design-system-feats.md, A family's page): a pushed route with Back, the family's name as the title, its subtitle with "7 of 18 earned" and the meter, the
// Show choice (All, Earned, Not earned), the view switch (Grid, List) and the family's feats in a grid of three or a list of rows. A cell or a row opens the feat's sheet. Back returns to the first level, which is kept as it was.
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { FEATS, type Tier } from "../../campaign/feats/catalogue";
import type { FamilyFields } from "../../campaign/feats/share/card-fields";
import { Segmented } from "../../ui/segmented";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { BodyText, NavBar, Screen } from "../kit/chrome";
import { goBack } from "../nav/go-back";
import { useListGutter } from "../nav/list-gutter";
import { familyPage, pageItems, pageRows, type GridItem, type RowItem } from "./cabinet";
import { CellLine } from "./cells";
import { setShow, setView, useShow, useView } from "./filters";
import { FeatRow } from "./list-rows";
import { familyFields } from "./share/share-cards";
import { ShareButton } from "./share/share-button";
import { ShareSheet } from "./share/share-sheet";
import { FAMILY_SHARE_LABEL } from "./share/share-words";
import { FeatSheetHost } from "./sheet-host";
import { FamilyMeter } from "./tiles";
import { useFeats } from "./use-feats";
import { GridGlyph, ListGlyph } from "./view-glyphs";
import { emptyPageLine, meterText, SHOW_OPTIONS, SHOW_WORDS, TIER_SECTIONS, TIER_WORDS, VIEW_OPTIONS, VIEW_WORDS } from "./words";

const VIEW_GLYPHS = { grid: (color: string) => <GridGlyph color={color} />, list: (color: string) => <ListGlyph color={color} /> };

export function FamilyView({ tier }: { tier: Tier }) {
  const router = useRouter();
  const list = useListGutter();
  const s = useUiScale();
  const show = useShow();
  const view = useView();
  const feats = useFeats();
  // The family card a Share button opened; it ends when the page is left, as the feat's sheet does.
  const [shared, setShared] = useState<FamilyFields | null>(null);
  useFocusEffect(useCallback(() => () => setShared(null), []));
  const page = familyPage(FEATS, tier, show, feats.earnedAt);
  const items: (GridItem | RowItem)[] = view === "list" ? pageRows(page.cells) : pageItems(page.cells);
  return (
    <Screen testID={`feats-family-${tier}`} scene="calm">
      <NavBar onBack={() => goBack(router, "/feats")} backTestID="feats-family-back" backLabel="Feats" title={TIER_WORDS[tier]} />
      <View className="min-h-0 flex-1" testID="feats-family-list" onLayout={list.onLayout}>
        <FlashList
          data={items}
          extraData={{ data: feats.data, show, view }}
          keyExtractor={(item) => item.id}
          getItemType={(item) => item.type}
          style={{ flex: 1 }}
          contentContainerStyle={list.contentContainerStyle}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ gap: 10 * s, paddingBottom: 10 * s }}>
              {/* The meter under it says the count to a reader, so the line's spoken text is the subtitle alone. */}
              <Text testID="feats-family-line" accessible accessibilityLabel={TIER_SECTIONS[tier]} className="text-body text-muted">
                {TIER_SECTIONS[tier]} · <Text className="text-moon">{meterText(page.earned, page.total)}</Text>
              </Text>
              <FamilyMeter earned={page.earned} total={page.total} testID="feats-family-meter" />
              {/* A family with a feat earned can be shared; one with none has nothing of the player's to show. */}
              {page.earned > 0 ? (
                <View className="items-start">
                  <ShareButton testID="feats-family-share" label={FAMILY_SHARE_LABEL(TIER_WORDS[tier])} night onPress={() => setShared(familyFields(tier, feats.earnedAt, Date.now()))} />
                </View>
              ) : null}
              <View className="flex-row items-center" style={{ gap: 14 * s }}>
                <View className="min-w-0 flex-1">
                  <Segmented options={SHOW_OPTIONS} value={show} onChange={setShow} testIDPrefix="feats-show" accessibilityLabel="Show" words={SHOW_WORDS} stretch />
                </View>
                <Segmented options={VIEW_OPTIONS} value={view} onChange={setView} testIDPrefix="feats-view" accessibilityLabel="View" words={VIEW_WORDS} labels={VIEW_WORDS} glyphs={VIEW_GLYPHS} compact />
              </View>
            </View>
          }
          ListEmptyComponent={
            <BodyText tone="muted" className="pt-2 text-center" testID="feats-family-empty">
              {emptyPageLine(show)}
            </BodyText>
          }
          ListFooterComponent={<View className="pb-safe" />}
          renderItem={({ item }) => {
            if (item.type === "line") return <CellLine cells={item.cells} onOpen={(cell) => feats.open(cell.feat)} />;
            if (item.type === "row") return <FeatRow cell={item.cell} progress={feats.data.progress.get(item.cell.feat.id)} onPress={() => feats.open(item.cell.feat)} />;
            return null;
          }}
        />
      </View>
      {feats.sheet ? <FeatSheetHost model={feats.sheet} onClose={feats.closeSheet} /> : null}
      {shared ? <ShareSheet fields={shared} onClose={() => setShared(null)} /> : null}
    </Screen>
  );
}
