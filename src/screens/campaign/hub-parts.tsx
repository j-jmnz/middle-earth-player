// The parts the two hubs share (docs/design-system.md, Campaigns (campaign list) and Scenarios): the hero over the current run's
// scene, a row for each other run, a tile for each catalog entry and the locked tiles. The page frame that sets them in order is hub-page.tsx.
import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { dropShadowOf, lapShadowOf, rowSurface, tileSurface } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTheme } from "../../ui/theme";
import { useTableTokens } from "../../ui/use-table-tokens";
import { textSize, useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { MIN_MAIN } from "../nav/split-columns";
import { PAGE_INSET, RAIL, columnsFor } from "../../ui/size-class";
import { useWords } from "../../ui/words";
import { withSound } from "../../ui/sound/sound";
import { SceneArt, type BundledPicture } from "../art/art";
import { FACES } from "../../ui/art/crop";
import { Chevron, Eyebrow, RingMark, useTitleShadow } from "../kit/chrome";
import { FoldSection } from "../kit/fold-section";
import { HeroTile, type HeroFace } from "../art/hero-tile";
import { HeroTrio } from "../art/hero-trio";
import { usePalette } from "../kit/palette-hook";
import { LARGE_NAME, ROW_GAP, extraLines, isLowHero, lowPaintingHeight, lowTitleExtra, paintingHeight } from "./hub-fit";
import { Text } from "../../ui/text";
import { RunMoreButton, type Frame } from "./run-menu";
import { CATALOG_TILE, useGridWidth } from "./use-grid-width";

// How far a fellowship painting laps over the one before it.
const OVERLAP = 10;

/**
 * The words over the current run's scene: the run's name large, with no overline (user request, 2026-11-08), an optional muted line under it, and
 * the fellowship as their paintings (`HeroTile`: the card's painting with its name and sphere, no ring), one row per seat, each
 * lapping a little over the right edge of the one before it and shadowing it. Hero titles carry a dark shadow on Dark; on Light the
 * words sit in a soft glow of the ground, so they read over a dark scene. `testID` is the title's. `overline` is the kind of journey ("Progression", "Campaign"), over the title only while the
 * player has journeys of both kinds.
 */
export function RunHero({ title, detail, overline, next, seats, testID }: { title: string; detail?: string; overline?: string; next?: string; seats: readonly (readonly HeroFace[])[]; testID: string }) {
  const t = useTableTokens();
  const palette = usePalette();
  const theme = useTheme();
  const { size, s, short, width, height } = useSizeClass();
  const insets = useSafeAreaInsets();
  const shadow = useTitleShadow();
  const w = useWords();
  // A phone or a handheld on its side takes the phone's title, and paintings that leave Resume on the first screen.
  const low = isLowHero(size, height / s);
  const big = size === "compact" || low ? 38 : 60;
  const rows = seats.filter((seat) => seat.length > 0);
  // Two seats take two shorter, denser rows; a tight window (Large or Extra large scale, a short phone) shorter tiles still, so the hero's primary
  // stays on the first screen; a compact window too short for them all takes them shorter still (hub-fit.ts).
  const two = rows.length > 1;
  const tight = short || s > 1;
  const usual = size === "compact" ? (two ? (tight ? 80 : 92) : tight ? 112 : 140) : two ? 130 : 180;
  const inset = (insets.top + Math.max(insets.bottom, 12)) / s;
  const extra = extraLines({ title, next, overline: overline != null, room: width / s - 2 * PAGE_INSET });
  // The title's room beside the rail: at least MIN_MAIN where the other journeys may stand beside the hero.
  const lowRoom = size === "expanded" ? MIN_MAIN : width / s - RAIL - 2 * PAGE_INSET;
  const lowInset = (insets.top + insets.bottom) / s;
  const lowExtra = lowTitleExtra({ title, overline: overline != null, room: lowRoom });
  const fitted = low ? lowPaintingHeight({ tall: height / s, rows: rows.length, usual, inset: lowInset, extra: lowExtra }) : usual;
  const tile = (size === "compact" ? paintingHeight({ tall: height / s, rows: rows.length, usual, inset, extra }) : fitted) * s;
  const slots = Math.max(3, ...rows.map((row) => row.length));
  // Four to a phone's row are as narrow as two seats' tiles, so their names take the dense size too, as does a tile too short for the large one.
  const dense = two || (size === "compact" && slots > 3) || ((size === "compact" || low) && tile < LARGE_NAME * s);
  const names = (row: readonly HeroFace[]) => row.map((hero) => hero.name).join(", ");
  const spoken = two ? rows.map((row, seat) => w.hubPlayerNames({ seat: seat + 1, names: names(row) })).join("; ") : names(rows[0] ?? []);
  return (
    <View>
      <View>
        {/* The glow is centred and reaches nothing at its box's edges, which stay inside the scroll's 8 pt bleed, so it has no edge. */}
        {theme === "light" ? (
          <View
            pointerEvents="none"
            style={{ position: "absolute", left: -8 * s, right: -8 * s, top: -28 * s, bottom: -24 * s, backgroundImage: `radial-gradient(50% 50% at 50% 50%, ${withAlphaHex(palette.night, 0.78)} 0%, ${withAlphaHex(palette.night, 0.5)} 55%, ${withAlphaHex(palette.night, 0)} 100%)` }}
          />
        ) : null}
        {overline ? <Eyebrow onArt>{overline}</Eyebrow> : null}
        <Text testID={testID} accessibilityRole="header" className="font-display text-bone" style={{ fontSize: big * s, lineHeight: big * 1.06 * s, ...shadow }}>
          {title}
        </Text>
        {detail ? (
          <Text className="mt-1 text-label text-muted" style={shadow}>
            {detail}
          </Text>
        ) : null}
      </View>
      {rows.length > 0 ? (
        <View className="mt-4" style={{ gap: ROW_GAP * s }} accessible accessibilityLabel={w.hubFellowship({ spoken })}>
          {rows.map((row, index) => (
            <View key={index} className="flex-row">
              {/* Each painting laps a little over the right edge of the one before it, whose name keeps clear of that edge (`lapped`), and
                  casts a shadow on it, so the row reads as cards laid one on another. The lapping edge draws no line. */}
              {row.map((hero, at) => (
                <View key={`${hero.code}:${at}`} className="flex-1 flex-row" style={{ marginLeft: at === 0 ? 0 : -OVERLAP * s }}>
                  <HeroTile hero={hero} height={tile} crop={FACES} dense={dense} lapped={size === "compact" ? (at < row.length - 1 ? OVERLAP : 0) : undefined} shadow={at === 0 ? dropShadowOf(t, 10, 22, 0.8) : lapShadowOf(t)} />
                </View>
              ))}
              {/* A short row keeps its tiles the width of a full one. */}
              {Array.from({ length: slots - row.length }, (_, gap) => (
                <View key={`gap${gap}`} className="flex-1" style={{ marginLeft: -OVERLAP * s }} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Another open run: one 62 pt row that opens it, with the first seat's three heroes (`HeroTrio`), its title and a line under it, then the
 * More button that opens its menu (run-menu.tsx).
 */
export function RunRow({
  testID,
  title,
  overline,
  line,
  heroes,
  accessibilityLabel,
  accessibilityHint,
  more,
  onPress,
}: {
  testID: string;
  title: string;
  // The kind of journey over the title ("Progression", "Campaign"), only while the player has both kinds.
  overline?: string;
  line: string;
  heroes: readonly HeroFace[];
  accessibilityLabel: string;
  accessibilityHint?: string;
  // The More button (run-menu.tsx): its spoken label, whether its menu is open, and what opens it.
  more: { label: string; expanded: boolean; onOpen: (anchor: Frame) => void };
  onPress: () => void;
}) {
  const t = useTableTokens();
  const { s } = useSizeClass();
  // The row's press is a layer under its words and the More button sits beside them, never inside the row's button
  // (docs/design-system.md, Components, List row), as `SplitListRow` does.
  return (
    <View className="flex-row items-center overflow-hidden rounded-item" style={{ minHeight: 62 * s, paddingLeft: 12 * s, paddingRight: 2 * s }}>
      <Pressable
        testID={testID}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={withSound(onPress, "ui.confirm")}
        style={StyleSheet.absoluteFill}
      >
        {({ pressed }) => <View style={{ flex: 1, ...rowSurface(pressed, t) }} />}
      </Pressable>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="min-w-0 flex-1 flex-row items-center gap-3">
        <HeroTrio heroes={heroes} />
        <View className="min-w-0 flex-1">
          {overline ? <Eyebrow>{overline}</Eyebrow> : null}
          <Text className="font-display text-heading text-bone" numberOfLines={1}>
            {title}
          </Text>
          <Text className="text-label text-muted" numberOfLines={1}>{line}</Text>
        </View>
      </View>
      <RunMoreButton testID={`${testID}-more`} label={more.label} expanded={more.expanded} onOpen={more.onOpen} />
    </View>
  );
}

/**
 * The other open runs under their heading: rows on a phone, two across on a medium tablet. `title` is the heading ("Other journeys").
 * With `fold` the heading is a FoldSection header (the Campaigns hub); without it, a plain eyebrow.
 */
export function OtherRuns({ testID, title, fold, children }: { testID: string; title: string; fold?: { id: string; folded: boolean; onFold: (folded: boolean) => void }; children: ReactNode }) {
  const s = useUiScale();
  const { size } = useSizeClass();
  // A lone row takes the whole column: half of one would cut its words beside an empty half.
  const grid = size === "medium" && Children.count(children) > 1;
  const rows = (
    <View className={grid ? "flex-row flex-wrap" : undefined} style={grid ? { rowGap: 8 * s, marginHorizontal: -4 * s } : { gap: 8 * s }}>
      {Children.map(children, (child) => (
        <View style={grid ? { width: "50%", paddingHorizontal: 4 * s } : undefined}>{child}</View>
      ))}
    </View>
  );
  if (fold) {
    return (
      <View testID={testID}>
        <FoldSection id={fold.id} title={title} count={Children.count(children)} folded={fold.folded} onFold={fold.onFold}>
          {rows}
        </FoldSection>
      </View>
    );
  }
  return (
    <View testID={testID} style={{ gap: 10 * s }}>
      <Eyebrow header>{title}</Eyebrow>
      {rows}
    </View>
  );
}

/** The hero's primary: full width on a phone, as wide as its words on its left outside one. */
export function PrimaryPlate({ children }: { children: ReactNode }) {
  const { size } = useSizeClass();
  if (size === "compact") return children;
  return <View style={{ alignSelf: "flex-start" }}>{children}</View>;
}

// The number in a small capsule on a scenario's art: the pool's count badge (`pool/cards.tsx`, h-6 min-w-6, rounded-control, a drop
// shadow, the accent number) on the surface the diamond had, so it reads over a bright sky on both themes. The number is its row's label.
function NumberBadge({ number }: { number: number }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View
      importantForAccessibility="no"
      className="items-center justify-center rounded-control"
      style={{ minWidth: 24 * s, height: 24 * s, paddingHorizontal: 6 * s, backgroundColor: t.depth === "light" ? palette.raisedTop : withAlphaHex(palette.night, 0.82), boxShadow: dropShadowOf(t, 2, 6, 0.8) }}
    >
      <Text className="font-display" style={{ fontSize: textSize(s, 12), lineHeight: 15 * s, color: palette.accentHigh }}>
        {String(number)}
      </Text>
    </View>
  );
}

// The night wash over a listed poster's scene (CatalogTile `listed`).
const LISTED_WASH = 0.2;

/**
 * The catalog's tiles, wrapped. `posters` is how many poster tiles sit across a tablet's row (0 for a phone's rows); posters keep one
 * width on every row (a short last row does not stretch): each cell is a column's share, the gutter its padding. `onLayout` gives the
 * posters' room.
 */
export function CatalogGrid({ posters, onLayout, children }: { posters: number; onLayout?: (event: LayoutChangeEvent) => void; children: ReactNode }) {
  const s = useUiScale();
  const grid = (
    <View className={posters ? "flex-row flex-wrap" : undefined} style={posters ? { rowGap: 12 * s, marginHorizontal: -6 * s } : { gap: 8 * s }}>
      {children}
    </View>
  );
  // The measured view is around the grid, whose own box reaches past the room by its gutter.
  // Keyed for the reason OtherRuns' is.
  return posters ? <View key="measured" onLayout={onLayout}>{grid}</View> : grid;
}

/**
 * One catalog entry on its scene: a 64 pt row on a phone (`posters` 0), a poster on a tablet. `number` is the book number in a small
 * capsule on the art. `tone` is the colour of `line`, which is left out when empty. `listed` is a tile inside a FlashList row
 * (docs/design-system.md, Performance): its poster casts no shadow and its scene takes a flat night wash in place of `ART_FILTER`.
 * `posterHeight` is the poster's height in logical points (270 expanded, 300 medium). `selected` rings the tile a pane shows.
 */
export function CatalogTile({
  testID,
  sceneId,
  picture,
  number,
  name,
  line,
  tone,
  accessibilityLabel,
  accessibilityHint,
  posters,
  listed,
  posterHeight,
  selected,
  onPress,
}: {
  testID: string;
  // The scenario whose scene the tile shows; null for a tile with a `picture` of its own.
  sceneId: string | null;
  picture?: BundledPicture;
  number?: number;
  name: string;
  line: string;
  tone: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  posters: number;
  listed?: boolean;
  posterHeight?: number;
  selected?: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  const t = useTableTokens();
  const { size, s } = useSizeClass();
  const badge = number == null ? null : <NumberBadge number={number} />;
  // The row grows with its words (no line cap, so a larger text size is never cut); the art stops growing at 100 pt so the words keep the room.
  const artWidth = Math.min(86 * s, 100);
  const artHeight = (artWidth * 64) / 86;
  return (
    <Pressable
      testID={testID}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      {...(selected == null ? {} : { accessibilityState: { selected } })}
      onPress={withSound(onPress, "ui.confirm")}
      style={posters ? { width: `${100 / posters}%`, paddingHorizontal: 6 * s } : undefined}
    >
      {({ pressed }) =>
        posters ? (
          <View className="overflow-hidden rounded-item" style={listed ? rowSurface(pressed, t) : tileSurface(pressed, t)}>
            <SceneArt scenarioId={sceneId} picture={picture} height={(posterHeight ?? (size === "expanded" ? 270 : 300)) * s} fade={0.55} fadeTo={palette.dusk} vivid={listed}>
              {/* Under the fade's words, the wash darkens the scene about as ART_FILTER's brightness does, with no filter to draw. */}
              {listed ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: withAlphaHex(palette.night, LISTED_WASH) }} /> : null}
              {badge ? (
                <View className="absolute" style={{ left: 12 * s, top: 12 * s }}>
                  {badge}
                </View>
              ) : null}
              <View className="absolute bottom-0 left-0 right-0" style={{ padding: 12 * s }}>
                <Text className="font-display text-heading text-bone" numberOfLines={3}>
                  {name}
                </Text>
                {line ? (
                  <Text className="text-label" style={{ color: tone }} numberOfLines={2}>
                    {line}
                  </Text>
                ) : null}
              </View>
            </SceneArt>
            {selected ? <View pointerEvents="none" className="rounded-item" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderWidth: 2, borderColor: palette.accentHigh }} /> : null}
          </View>
        ) : (
          <View className="flex-row items-center gap-3.5 overflow-hidden rounded-item pr-3" style={rowSurface(pressed, t)}>
            <View style={{ width: artWidth, height: artHeight }}>
              <SceneArt scenarioId={sceneId} picture={picture} width={artWidth} height={artHeight} vivid>
                <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: withAlphaHex(palette.night, 0.15) }} />
              </SceneArt>
              {badge ? (
                <View className="absolute" style={{ left: 6 * s, bottom: 6 * s }}>
                  {badge}
                </View>
              ) : null}
            </View>
            <View className="min-w-0 flex-1 py-2">
              <Text className="font-display text-heading text-bone">{name}</Text>
              {line ? (
                <Text className="text-label" style={{ color: tone }}>
                  {line}
                </Text>
              ) : null}
            </View>
            <Chevron direction="right" color={palette.faint} size={8} />
          </View>
        )
      }
    </Pressable>
  );
}

/**
 * What is not playable yet, as tiles that wrap (two to a row at phone width, so a name never breaks inside a word): faint, a locked ring,
 * not pressable and read as one label. Each tile starts from a 46% basis, not `flex-1`: in a wrapping row the native layout measures a
 * tile's words at its basis, and a basis of 0 puts one word on each line and makes the tile many times too tall. Outside compact they
 * follow the catalogue's grid: as many columns as the measured width holds at its tile width, never under three in a medium window.
 */
export function LockedTiles({ tiles, testID }: { tiles: readonly { id: string; name: string; caption: string }[]; testID?: string }) {
  const t = useTableTokens();
  const { size, s } = useSizeClass();
  const { width, measure } = useGridWidth();
  const compact = size === "compact";
  const columns = columnsFor(width, CATALOG_TILE, 12, s, size === "medium" ? 3 : 1);
  const cells = tiles.map((tile) => {
    const locked = (
      <View
        key={tile.id}
        testID={`locked-${tile.id}`}
        accessible
        accessibilityLabel={`${tile.name}, ${tile.caption}`}
        className="min-h-32 justify-end gap-1 rounded-item px-4 py-4"
        style={{ ...(compact ? { flexBasis: "46%" } : null), flexGrow: 1, ...rowSurface(false, t), opacity: 0.78 }}
      >
        <RingMark size={14} state="locked" />
        <Text className="mt-2 font-display text-heading text-faint">{tile.name}</Text>
        <Text className="text-label text-faint">{tile.caption}</Text>
      </View>
    );
    return compact ? (
      locked
    ) : (
      <View key={tile.id} style={{ width: `${100 / columns}%`, paddingHorizontal: 6 * s }}>
        {locked}
      </View>
    );
  });
  if (compact) {
    return (
      <View className="flex-row flex-wrap gap-3 pt-1" testID={testID ?? "locked-tiles"}>
        {cells}
      </View>
    );
  }
  return (
    <View key="measured" testID={testID ?? "locked-tiles"} onLayout={measure}>
      <View className="flex-row flex-wrap pt-1" style={{ rowGap: 12 * s, marginHorizontal: -6 * s }}>
        {cells}
      </View>
    </View>
  );
}
