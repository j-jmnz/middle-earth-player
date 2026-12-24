// The body of a family's page (docs/design-system-feats.md, A family's page): its subtitle with "7 of 18 earned", the meter, Share, the Show choice and the view switch, then the family's feats in a grid or a
// list of rows. The pushed page (family-view.tsx) draws it under its NavBar; an expanded window draws it as the Feats screen's right pane (wide.tsx), with the family's name as a heading over it. A cell or a
// row opens the feat's sheet; the sheet and the share panel belong to the screen that draws the body.
import { FlashList } from "@shopify/flash-list";
import { View } from "react-native";

import { FEATS, type Tier } from "../../campaign/feats/catalogue";
import type { FamilyFields } from "../../campaign/feats/share/card-fields";
import { Segmented } from "../../ui/choices/segmented";
import type { ColumnCap } from "../../ui/size-class";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { BodyText } from "../kit/chrome";
import { familyPage, pageItems, pageRows, type GridItem, type RowItem } from "./cabinet";
import { CellLine, PaneTitle } from "./cells";
import { setShow, setView, useShow, useView } from "./filters";
import { FeatRow } from "./list-rows";
import { familyFields } from "./share/share-cards";
import { ShareButton } from "./share/share-button";
import { FamilyMeter } from "./tiles";
import type { FeatsRead } from "./use-feats";
import { useFeatGrid } from "./use-feat-grid";
import { GridGlyph } from "./view-glyphs";
import { ListMark } from "../kit/chrome-marks";
import { emptyPageLine, showWords, SHOW_OPTIONS, tierSection, tierWord, VIEW_OPTIONS, viewWords } from "./words";

const VIEW_GLYPHS = { grid: (color: string) => <GridGlyph color={color} />, list: (color: string) => <ListMark color={color} /> };

/**
 * The family `tier` of what `feats` read. `heading` puts the family's name over it (the right pane, which has no NavBar); `cap` is the widest its column gets outside compact (a reading column when not
 * given); `seed` is the width of the room it is drawn in, when that is not the screen's (a pane), for the first frame.
 */
export function FamilyBody({ tier, feats, onShare, heading = false, cap, seed }: { tier: Tier; feats: FeatsRead; onShare: (fields: FamilyFields) => void; heading?: boolean; cap?: ColumnCap; seed?: number }) {
  const s = useUiScale();
  const w = useWords();
  const show = useShow();
  const view = useView();
  const { size } = useSizeClass();
  const grid = useFeatGrid(cap, seed);
  const page = familyPage(FEATS, tier, show, feats.earnedAt);
  const items: (GridItem | RowItem)[] = view === "list" ? pageRows(page.cells) : pageItems(page.cells, grid.fit.columns);
  return (
    <View className="min-h-0 flex-1" testID="feats-family-list" onLayout={grid.onLayout}>
      <FlashList
        data={items}
        extraData={{ data: feats.data, show, view, fit: grid.fit }}
        keyExtractor={(item) => item.id}
        getItemType={(item) => item.type}
        style={{ flex: 1 }}
        contentContainerStyle={grid.contentContainerStyle}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ gap: 10 * s, paddingBottom: 14 * s }}>
            {heading ? (
              <PaneTitle testID="feats-family-title">{tierWord(tier, w)}</PaneTitle>
            ) : null}
            {/* The meter under it says the count to a reader, so the line's spoken text is the subtitle alone. */}
            <Text testID="feats-family-line" accessible accessibilityLabel={tierSection(tier, w)} className="text-body text-muted">
              {tierSection(tier, w)} · <Text className="text-moon">{w.ftEarnedCount({ earned: page.earned, total: page.total })}</Text>
            </Text>
            <FamilyMeter earned={page.earned} total={page.total} testID="feats-family-meter" />
            {/* A family with a feat earned can be shared; one with none has nothing of the player's to show. */}
            {page.earned > 0 ? (
              <View className="items-start">
                <ShareButton testID="feats-family-share" label={w.a11yShareFamily({ word: tierWord(tier, w) })} night onPress={() => onShare(familyFields(tier, feats.earnedAt, Date.now()))} />
              </View>
            ) : null}
            <View className="flex-row items-center" style={{ gap: 14 * s }}>
              <View className={size === "compact" ? "min-w-0 flex-1" : undefined}>
                <Segmented options={SHOW_OPTIONS} value={show} onChange={setShow} testIDPrefix="feats-show" accessibilityLabel={w.a11yShow} words={showWords(w)} stretch />
              </View>
              <Segmented options={VIEW_OPTIONS} value={view} onChange={setView} testIDPrefix="feats-view" accessibilityLabel={w.a11yView} words={viewWords(w)} labels={viewWords(w)} glyphs={VIEW_GLYPHS} compact />
            </View>
          </View>
        }
        ListEmptyComponent={
          <BodyText tone="muted" className="pt-2 text-center" testID="feats-family-empty">
            {emptyPageLine(show, w)}
          </BodyText>
        }
        ListFooterComponent={<View className="pb-safe" />}
        renderItem={({ item }) => {
          if (item.type === "line") return <CellLine cells={item.cells} progress={feats.data.progress} fit={grid.fit} onOpen={(cell) => feats.open(cell.feat)} />;
          if (item.type === "row") return <FeatRow cell={item.cell} progress={feats.data.progress.get(item.cell.feat.id)} onPress={() => feats.open(item.cell.feat)} />;
          return null;
        }}
      />
    </View>
  );
}
