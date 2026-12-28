// The page frame of the two hubs (docs/design-system.md, Campaigns (campaign list) and Scenarios): the head, then the hero over its scene and
// the other runs, then the catalog and Coming later. `HubPage` scrolls them in a ScrollView (Campaigns, whose catalog is a few tiles);
// `HubListPage` holds the head as the header of a FlashList whose items are the catalog (Scenarios, whose boxes hold a picture row for
// every playable scenario: docs/design-system.md, Performance).
import { FlashList, type FlashListRef, type ListRenderItem } from "@shopify/flash-list";
import { useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Platform, View, type LayoutChangeEvent, type ScrollView } from "react-native";

import { HUB_WIDE, PAGE_INSET, WIDE, capWidth, roomWidth, sidePads } from "../../ui/size-class";
import { useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { HeroArt } from "../art/art";
import { HubHeader, Screen, ScreenScroll } from "../kit/chrome";
import { heroDrop as heroDropOf, isLowHero, lowDrop } from "./hub-fit";
import { SHADOW_ROOM } from "../kit/chrome-frame";
import { ToastView } from "../kit/toast-view";
import { useFirstAward } from "../feats/use-first-award";
import { SIDE_PANE, seedWidth } from "../nav/split-columns";
import { useSplitColumns } from "../nav/use-split-columns";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

type HeadProps = {
  testID: string;
  // The head's title and its own controls (History); the menu follows them.
  title: string;
  actions?: ReactNode;
  hero?: ReactNode;
  heroAction?: ReactNode;
  // The block holding the hero and its action.
  heroTestID?: string;
  sceneId?: string | null;
  others?: ReactNode;
  // Leaves the head's row alone, over its scene: the hero and the other runs step aside for what a search in the head row found.
  headOnly?: boolean;
};

/**
 * The head of a hub and its scene. On a tablet in landscape with room for two columns (docs/design-system.md, Tablets) and both a hero and
 * other runs, the hero is on the left over its scene and the other runs on the right. Else one column. The hero's scene is `sceneId`; with
 * no hero the page takes the moon backdrop and no art. `hero` is the run's words and fellowship, `heroAction` the primary under them: a
 * tablet keeps the action (and, in one column, the whole hero) to a readable measure. `head` starts with the measurer of the columns, so
 * it goes at the top of the scroll's content.
 */
function useHubHead({ testID, title, actions, hero, heroAction, heroTestID, sceneId, others, headOnly = false }: HeadProps): { head: ReactNode; art: ReactNode; wide: boolean } {
  const s = useUiScale();
  const { width, height, size: windowSize } = useSizeClass();
  const columns = useSplitColumns(SIDE_PANE);
  const { size } = columns;
  const split = size === "expanded" && hero && others ? columns.side : null;
  const twoColumns = split != null;
  // The hero words sit low over the scene: the scene's art fills the top of the page and they start where it begins to fade. A low
  // or scaled window (its height in points over the UI scale) drops them less, so the hero's primary stays on the first screen.
  const tall = height / s;
  const wideDrop = isLowHero(windowSize, tall) ? lowDrop(tall) : clamp(tall * 0.2, 96, 330);
  const heroDrop = hero ? (size === "compact" ? heroDropOf(tall) : wideDrop) * s : 0;
  const header = <HubHeader title={title}>{actions}</HubHeader>;
  // On a tablet the hero keeps a readable measure rather than spanning its column.
  const measure = size === "expanded" ? { maxWidth: 620 * s } : undefined;
  const action = heroAction ? <View style={measure}>{heroAction}</View> : null;
  // In two columns the hero spans its column and only its action keeps the measure; in one column the whole hero is capped (below).
  const heroBlock = hero ? (
    <View testID={heroTestID} style={{ gap: 18 * s }}>
      {hero}
      {action}
    </View>
  ) : null;
  const page = headOnly ? (
    <>{header}</>
  ) : twoColumns ? (
    <>
      {header}
      {/* The hero on the left over its scene, the other runs on the right, no wider together than a wide column (the hero's paintings
          do not grow with the window); the catalog and Coming later under both, the page's full width. */}
      <View className="flex-row items-start" style={{ gap: split.gap, maxWidth: WIDE * s }} testID={`${testID}-columns`}>
        <View className="min-w-0 flex-1" style={{ paddingTop: heroDrop }}>
          {heroBlock}
        </View>
        <View style={{ width: split.side, paddingTop: 24 * s }}>{others}</View>
      </View>
    </>
  ) : (
    <>
      {header}
      <View style={{ gap: 18 * s, paddingTop: heroDrop, ...measure }}>
        {heroBlock}
        {others}
      </View>
    </>
  );
  // An expanded window scrolls in a wide column; the measurer (outside the columns) decides whether it splits.
  const head = (
    <>
      {size === "expanded" ? <View style={{ height: 0 }} onLayout={columns.measure} /> : null}
      {page}
    </>
  );

  // The scene of the hero: wider than the window and centred on it, so in two columns it runs under the other runs as well
  // (user report, 2026-12-01: the right column sat on bare black).
  const art = hero ? <HeroArt scenarioId={sceneId} width={Math.max(520 * s, width + 120 * s)} height={(size === "compact" ? 540 : twoColumns ? 760 : 820) * s} /> : null;
  return { head, art, wide: size === "expanded" };
}

/**
 * The hub in a ScrollView: the head, then the catalog and Coming later. `onCatalogLayout` gives the y of the catalog in the scroll's
 * content, so a screen can scroll it into view.
 */
export function HubPage({
  catalog,
  coming,
  scrollRef,
  onCatalogLayout,
  overlay,
  ...headProps
}: HeadProps & {
  catalog: ReactNode;
  coming?: ReactNode;
  // A layer over the page, under the toast: the other runs' More menu (run-menu.tsx).
  overlay?: ReactNode;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  onCatalogLayout?: (y: number) => void;
}) {
  const s = useUiScale();
  const { head, art, wide } = useHubHead(headProps);
  const { hero, others, testID } = headProps;
  // The first award's one line is a toast, told from the hub in front (feats/use-first-award.ts).
  useFirstAward();
  return (
    // Over its scene the page takes the hero backdrop, whose fog stays below the picture (HeroArt draws its own over it).
    <Screen testID={testID} scene={art ? "hero" : "moon"} art={art}>
      <ScreenScroll scrollRef={scrollRef} max={wide ? HUB_WIDE : "readable"}>
        {head}
        {/* The catalog and Coming later are the page's last block, a direct child of the scroll's content so its y is the content's. */}
        <View style={{ gap: 18 * s, paddingTop: hero || others ? 18 * s : 0 }} onLayout={(event) => onCatalogLayout?.(event.nativeEvent.layout.y)}>
          {catalog}
          {coming}
        </View>
      </ScreenScroll>
      {overlay}
      <ToastView />
    </Screen>
  );
}

/**
 * The hub as one FlashList: the head is its header and `items` the catalog under it, so only the rows in view are mounted and a row
 * scrolled away is recycled. `renderItem` is handed `lead`, true for the first item, which sits 18 pt under the hero or the other runs
 * (none without either), as `HubPage`'s catalog does. The list keeps `ScreenScroll`'s frame: it reaches past the page inset (8 pt on a phone), and
 * outside compact its content is a column at the cap, placed as `ScreenScroll`'s. `listRef` lets the screen scroll an item to the top (its search on
 * focus); `pane` stands beside the list, from the head's top, `onPageLayout` gives the room the two share and `onContentLayout` the width of
 * the list's content; `fill` adds a window's height under the items, so a list a search made short still holds that item at the top. A drag
 * dismisses the keyboard, except on the web beside a rail or sidebar, where the search sits in the head row.
 */
export function HubListPage<T extends { id: string; type: string }>({
  items,
  renderItem,
  listTestID,
  listRef,
  fill = false,
  overlay,
  pane,
  onPageLayout,
  onContentLayout,
  ...headProps
}: HeadProps & {
  pane?: { width: number; gap: number; node: ReactNode } | null;
  onPageLayout?: (event: LayoutChangeEvent) => void;
  onContentLayout?: (event: LayoutChangeEvent) => void;
  // A layer over the list, under the toast: the other runs' More menu (run-menu.tsx).
  overlay?: ReactNode;
  items: readonly T[];
  renderItem: (item: T, lead: boolean) => ReactNode;
  listTestID?: string;
  listRef?: RefObject<FlashListRef<T> | null>;
  fill?: boolean;
}) {
  const { size, s, width: windowWidth, rail, large } = useSizeClass();
  const { head, art, wide } = useHubHead(headProps);
  const { hero, others, testID, headOnly } = headProps;
  useFirstAward();
  // How far the list reaches past the page inset, so a panel's shadow is not cut at its edge: outside compact ScreenScroll's room.
  const bleed = (size === "compact" ? 8 : SHADOW_ROOM) * s;
  // Outside compact the first frame takes the window less the page inset, plus what the list reaches past it, so it opens in the column.
  const [listWidth, setListWidth] = useState(() => (size === "compact" ? 0 : seedWidth(size, roomWidth(windowWidth, large, s), s, PAGE_INSET) + 2 * bleed));
  const [listHeight, setListHeight] = useState(0);
  const cap = capWidth(size, wide ? HUB_WIDE : "readable", s);
  // As ScreenScroll, the content is min(the list's width, the cap plus twice the bleed) wide, padded by the bleed inside, at the start beside a rail or sidebar
  // and centred else: the same padding here.
  const pads = sidePads(cap == null || listWidth === 0 ? 0 : Math.max(0, Math.floor((listWidth - 2 * bleed - cap) / 2)), rail);
  // The web ScrollView takes "on-drag" to mean any scroll, so a search in the head row would lose focus as its results shorten the list.
  const keepsFocus = rail && Platform.OS === "web";
  const first = items[0]?.id;
  const render: ListRenderItem<T> = ({ item }) => {
    const lead = item.id === first;
    return <View style={lead && !headOnly && (hero || others) ? { paddingTop: 18 * s } : undefined}>{renderItem(item, lead)}</View>;
  };
  return (
    <Screen testID={testID} scene={art ? "hero" : "moon"} art={art}>
      {/* The list and, where a screen has one, the pane beside it. The list keeps its place in the tree whether the pane shows or not. */}
      <View className="min-h-0 flex-1 flex-row" onLayout={onPageLayout}>
        <View className="min-h-0 flex-1" style={{ marginHorizontal: -bleed }}
          onLayout={(event) => {
            setListWidth(event.nativeEvent.layout.width);
            setListHeight(event.nativeEvent.layout.height);
          }}
        >
          <FlashList
            ref={listRef}
            testID={listTestID}
            data={items}
            keyExtractor={(item) => item.id}
            getItemType={(item) => item.type}
            renderItem={render}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingLeft: bleed + pads.left, paddingRight: bleed + pads.right, paddingBottom: 32 * s }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={keepsFocus ? "none" : "on-drag"}
            ListHeaderComponent={<View onLayout={onContentLayout}>{head}</View>}
            ListFooterComponent={fill ? <View style={{ height: listHeight }} /> : null}
          />
        </View>
        {pane ? <View style={{ width: pane.width, marginLeft: pane.gap }}>{pane.node}</View> : null}
      </View>
      {overlay}
      <ToastView />
    </Screen>
  );
}
