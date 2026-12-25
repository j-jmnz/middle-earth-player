// The quest advance screen (quest-advance.ts; user request, 2026-10-29): the stage the quest advanced to, large over the dimmed table
// like the card preview (card-preview.tsx) but with no Details. Its column names the stage and how it is completed, then holds one of
// two things: the Progress button, which goes back to the table, or, while the stage's own When Revealed asks the player something,
// that question: its options as tiles and the dock's buttons that answer it (dock/buttons.tsx, the same two taps as the dock). An option
// that is a card (the encounter cards a stage looks at) shows large in the stage's place once it is picked, so the player reads it before
// the answer. A tap on the dimmed screen does nothing: the screen holds the moment until Progress, or the answer, sends the player back to the table.
// A stage whose side A has printed lines opens on side A and turns to side B on a tap, and a switch shows either side (quest-advance.ts).
// On any stage after the first, Earlier stages opens the stages defeated before it, each side A and side B, in the card preview over this screen.
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { CardImage } from "../../ui/card-image.tsx";
import { BAR_PAD, MENU_BUTTON } from "../chrome/top-bar-layout.ts";
import { ringRoom, ringScroll } from "../../ui/focus-ring-style.ts";
import { PreviewPicture, type PreviewCard } from "../cards/card-preview.tsx";
import { DockButtons } from "../choice/dock/buttons.tsx";
import { DialGridView } from "../chrome/dial-grid.tsx";
import { useGridPick } from "../chrome/grid-pick.ts";
import type { DialGrid } from "./dials.ts";
import { springConfig, timing, useMotionScale } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import { fitCard, previewSideSize, previewSize } from "../cards/preview-size.ts";
import { PrimaryButton, SecondaryButton } from "../../ui/buttons.tsx";
import { ControlSlotContext, useSizeClass } from "../../ui/use-size-class.ts";
import { Tile } from "../choice/sheet-paper.tsx";
import type { PictureSource } from "../canvas/table-canvas-types.ts";
import { pickedRead, trayTiles } from "../choice/tray-logic.ts";
import { cardCorner } from "../../ui/card-corner.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import type { TableChoice } from "../choice/use-table-choice.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";
import { Segmented } from "../../ui/choices/segmented.tsx";
import { announce } from "../../ui/announce.ts";
import { useWords, wordsNow } from "../../ui/words/index.ts";
import type { Side } from "./quest-advance.ts";

// Opaque once the screen is up: at 90% the table's dock and rows showed through the column's words.
const SCRIM = 1;

const SIDES: readonly Side[] = ["A", "B"];

// Under options that are cards: a tap picks one and shows it large; a long press opens it in the card preview (Right-click on the web, click-words.ts).

// A screen this many points tall or less, at Medium, is short for the question's column.
const SHORT = 440;
// The Caves Map beside the question: its width least and most, and the least width of the column of words beside it, at Medium.
const MAP_MIN = 280;
const MAP_MAX = 460;
const MAP_TEXT = 250;
// How far the header stays from the right edge, clear of the table menu button (about 60 from the edge, 16 of it the column's padding).
const MENU_CLEAR = MENU_BUTTON + 2 * BAR_PAD - 16;

export function QuestAdvanceView({
  card,
  sideA,
  opensOn,
  revealed,
  words,
  button,
  asks,
  grid,
  choice,
  picture,
  onRead,
  pickedCard,
  onProgress,
  onEarlier,
}: {
  card: PreviewCard;
  // The stage's side A when the screen offers it (quest-advance.ts hasSideA): the screen opens on it and turns to `card`, its side B.
  sideA: PreviewCard | null;
  // The side the screen opens on (quest-advance.ts advanceSides): A when side A's lines resolved in this moment or its effect asks.
  opensOn: Side;
  // What the stage's reveal did that no card shows, a line each (quest-advance.ts revealLines).
  revealed: readonly string[];
  words: { eyebrow: string | null; title: string; detail: string | null; also: readonly string[] };
  // The button back to the table (advanceButton): Begin, Continue or Progress.
  button: { label: string; hint: string };
  // The stage's When Revealed is asking: its question stands in place of Progress.
  asks: boolean;
  // The Caves Map when the question offers caves (The Glittering Caves' swap and progress): it stands in the stage card's place and a tap on its tiles picks (grid-pick.ts); the rows stay the way to pick for a screen reader. Null: the stage card.
  grid: DialGrid | null;
  choice: TableChoice;
  picture: (code: string) => PictureSource | null;
  // A long press on an option shows that card large over this screen (card-preview.tsx).
  onRead: (cardId: string) => void;
  // The picked option's card as the large card shows it, in the stage's place; null keeps the stage.
  pickedCard: (cardId: string) => PreviewCard | null;
  onProgress: () => void;
  // Opens the stages defeated before this one (table-preview.ts earlierStageSides); null on the quest's first stage.
  onEarlier: (() => void) | null;
}) {
  const w = useWords();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = useMotionScale();
  const t = useTableTokens();
  const s = useUiScale();
  const progress = useSharedValue(scale === 0 ? 1 : 0);
  // The side on screen, and the turn between the sides: 0 on side A, 1 on side B. `turned`: side B has been shown once (Turn to side B is offered
  // only before); `settled`: the turn has ended, so the primary that replaced Turn to side B does not take a second tap meant for the turn.
  const [side, setSide] = useState<Side>(sideA != null ? opensOn : "B");
  const [turned, setTurned] = useState(side === "B");
  const [settled, setSettled] = useState(true);
  const turn = useSharedValue(side === "A" ? 0 : 1);
  const wide = screen.width > screen.height;
  // On a short wide screen (a phone on its side) the rows are dense (one line each), so four fit with the answer; the question's own sentence stays above them, where the choice is read.
  const short = wide && screen.height < SHORT * s;
  // In a window with height (not a phone on its side) the button is as wide as its word, not the column, which grows with the fit
  // factor (docs/design-system-table.md, Wide window).
  const shortWindow = useSizeClass().short;
  const sheet = choice.sheet;
  const tiles = asks ? trayTiles(sheet) : [];
  const marks = new Set(choice.choice.ids);
  const pick = useGridPick(asks ? grid : null, tiles.map((tile) => tile.id), choice.choice.ids, choice.onTile);
  // The map stands in the stage card's place while the question offers caves; a button shows the card.
  const [cardShown, setCardShown] = useState(false);
  const mapMode = grid != null && pick != null && !cardShown;
  const pickedId = pickedRead(tiles, choice.choice.ids);
  const shown = (pickedId ? pickedCard(pickedId) : null) ?? card;
  const roomW = screen.width - insets.left - insets.right;
  const roomH = screen.height - insets.top - insets.bottom;
  const size = wide ? previewSideSize(roomW, roomH, card.landscape ?? false, s) : previewSize(screen.width, roomH, card.landscape ?? false, s);
  // The picked card is fitted inside the stage's box, so the column beside it, the option just tapped and the answer never move.
  const inner = shown === card ? size : fitCard(size, shown.landscape ?? false);
  // The map's width: what the screen has beside a column of at least MAP_TEXT, no wider than the Caves Map panel (a tile holds a name on two lines).
  const mapWidth = wide ? Math.min(MAP_MAX * s, Math.max(MAP_MIN * s, roomW - 52 * s - MAP_TEXT * s)) : Math.min(MAP_MAX * s, screen.width - 32 * s - insets.left - insets.right);
  useEffect(() => {
    if (scale > 0) progress.set(withSpring(1, springConfig(MOTION.previewIn, scale)));
  }, [progress, scale]);
  useEffect(() => {
    const to = side === "A" ? 0 : 1;
    if (scale === 0) turn.set(to);
    else {
      turn.set(
        withTiming(to, timing(MOTION.stageTurn, scale), (finished) => {
          if (finished) scheduleOnRN(setSettled, true);
        }),
      );
    }
    return () => cancelAnimation(turn);
  }, [side, scale, turn]);
  // Side A narrows to nothing over the first half of the turn and side B widens over the second.
  const sideAStyle = useAnimatedStyle(() => {
    const across = Math.cos(Math.PI * turn.get());
    return { opacity: across > 0 ? 1 : 0, transform: [{ scaleX: Math.max(0.001, across) }] };
  });
  const sideBStyle = useAnimatedStyle(() => {
    const across = -Math.cos(Math.PI * turn.get());
    return { opacity: across > 0 ? 1 : 0, transform: [{ scaleX: Math.max(0.001, across) }] };
  });
  // Turn to side B stands in the primary's place until side B was shown once; the side switch only changes the side.
  const turning = sideA != null && !turned && !asks;
  const turnOver = () => {
    setSettled(scale === 0);
    setSide("B");
    setTurned(true);
    announce(wordsNow().sideB);
  };
  const ignore = () => undefined;
  // Both sides are drawn while the stage itself is shown (not a picked option's card).
  const sides = sideA != null && shown === card ? sideA : null;
  const corner = cardCorner(inner.width, inner.height);
  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) * SCRIM }));
  const cardStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return { opacity: Math.min(1, Math.max(0, p * 1.4)), transform: [{ translateY: (1 - p) * 28 * s }, { scale: 0.82 + 0.18 * p }] };
  });
  // A bare choice (words/asks.ts `bare`) says its sentence alone and the stage sheet carries the printed paragraph, so a short screen drops the stage detail line.
  const bare = sheet.kind === "pick" && sheet.bare === true;
  // How to pick is said while Beginner hints is on; the disabled answer says it to a screen reader.
  const guide = useStore(tableSettings, (state) => state.settings.guide);
  const reads = guide && tiles.some((tile) => tile.readId);
  const note = choice.header.note;
  // The question's own sentence and the card's printed line it ends with: the stage card beside it carries that line, so the sentence stands alone (a screen reader hears both). The Caves Map takes the card's place, so there the line stays, below the rows on a short screen.
  const printed = sheet.kind === "pick" ? (sheet.printed ?? null) : null;
  const splits = note != null && printed != null && printed !== "" && note.endsWith(printed) && note.length > printed.length;
  const ask = splits ? note.slice(0, note.length - printed.length).trim() : note;
  const told = mapMode ? note : ask;
  return (
    <View testID="quest-advance" accessibilityViewIsModal onAccessibilityEscape={asks ? undefined : onProgress} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.night }, scrimStyle]} />
      <View
        style={[
          StyleSheet.absoluteFill,
          wide ? styles.row : styles.column,
          { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left + 16 * s, paddingRight: insets.right + 16 * s },
        ]}
      >
        {mapMode ? (
          <Animated.View style={[{ width: mapWidth, maxHeight: roomH - 8 * s }, cardStyle]}>
            <ScrollView testID="quest-advance-map" style={{ flexGrow: 0, borderRadius: 16 * s, backgroundColor: t.paper }} contentContainerStyle={{ padding: 10 * s }}>
              <DialGridView grid={grid} onRead={onRead} pick={pick} legend={!short} />
            </ScrollView>
          </Animated.View>
        ) : (
          <Animated.View style={[{ width: size.width, height: size.height, alignItems: "center", justifyContent: "center" }, cardStyle]}>
            <View style={{ width: inner.width, height: inner.height, borderRadius: shown.source ? 0 : corner, overflow: "hidden", backgroundColor: shown.source || sides ? "transparent" : t.cardPaper }}>
              {sides ? (
                <>
                  {/* Each side is its own card, its paper with it when it has no picture, so the whole card narrows as it turns. */}
                  <Animated.View testID="quest-advance-side-a-card" importantForAccessibility={side === "A" ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={side !== "A"} aria-hidden={side !== "A"} style={[StyleSheet.absoluteFill, { borderRadius: corner, overflow: "hidden", backgroundColor: sides.source ? "transparent" : t.cardPaper }, sideAStyle]}>
                    <PreviewPicture card={sides} width={inner.width} height={inner.height} imageKey={`${sides.code}:A`} />
                  </Animated.View>
                  <Animated.View testID="quest-advance-side-b-card" importantForAccessibility={side === "B" ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={side !== "B"} aria-hidden={side !== "B"} style={[StyleSheet.absoluteFill, { borderRadius: corner, overflow: "hidden", backgroundColor: card.source ? "transparent" : t.cardPaper }, sideBStyle]}>
                    <PreviewPicture card={card} width={inner.width} height={inner.height} imageKey={`${card.code}:B`} />
                  </Animated.View>
                </>
              ) : (
                <PreviewPicture card={shown} width={inner.width} height={inner.height} />
              )}
            </View>
          </Animated.View>
        )}
        <View style={wide ? { flex: 1, maxWidth: (mapMode ? MAP_TEXT + 110 : 360) * s, minWidth: mapMode ? MAP_TEXT * s : undefined, marginLeft: 20 * s, maxHeight: roomH - 16 * s } : { width: size.width, marginTop: 16 * s, flexShrink: 1 }}>
          {/* On a short screen the stage's eyebrow and title share a line, so the rows below keep their room. */}
          {/* The table's menu button stands over the top right corner of the screen: the header stays clear of it, so a long title wraps instead of passing under it. */}
          <View style={short && asks ? { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8 * s, paddingRight: MENU_CLEAR * s } : { paddingRight: MENU_CLEAR * s }}>
            {words.eyebrow ? (
              <Text testID="quest-advance-eyebrow" className="font-display text-eyebrow uppercase text-accent">
                {words.eyebrow}
              </Text>
            ) : null}
            <Text testID="quest-advance-title" accessibilityRole="header" className={`${short && asks ? "" : "mt-1 "}font-display text-title text-bone`}>
              {words.title}
            </Text>
          </View>
          {/* The detail is side B's rule (its quest points, what holds it), so it waits until side B was shown. */}
          {words.detail && !(asks && short && bare) && (turned || side === "B") ? (
            <Text testID="quest-advance-detail" className="mt-1 text-label text-muted">
              {words.detail}
            </Text>
          ) : null}
          {words.also.map((line) => (
            <Text key={line} testID="quest-advance-also" className="mt-1 text-label text-muted">
              {line}
            </Text>
          ))}
          {revealed.length > 0 && !(asks && short) ? (
            <View testID="quest-advance-revealed" className="mt-2">
              <Text className="font-display text-eyebrow uppercase text-accent">When revealed</Text>
              {revealed.map((line) => (
                <Text key={line} className="mt-1 text-label text-bone">
                  {line}
                </Text>
              ))}
            </View>
          ) : null}
          {(sideA || onEarlier) && !(asks && short) ? (
            <View className="mt-3 flex-row flex-wrap items-center self-start" style={{ gap: 8 * s }}>
              {sideA ? <Segmented options={SIDES} value={side} onChange={setSide} testIDPrefix="quest-advance-side" accessibilityLabel={w.a11yCardSide} words={{ A: w.sideA, B: w.sideB }} compact /> : null}
              {onEarlier ? <SecondaryButton label={w.cpEarlierStages} testID="quest-advance-earlier" tone="bone" tight accessibilityHint={w.qaEarlierHint} onPress={onEarlier} /> : null}
            </View>
          ) : null}
          {asks && grid != null && pick != null ? (
            <View className="mt-2 self-start">
              <SecondaryButton label={cardShown ? "Show the map" : "Show the stage card"} testID="quest-advance-map-toggle" tone="bone" tight accessibilityHint={cardShown ? "Shows the Caves Map, where you tap two caves to swap them" : "Shows the stage card in place of the map"} onPress={() => setCardShown(!cardShown)} />
            </View>
          ) : null}
          {asks ? (
            <View testID="quest-advance-asks" className="mt-3" style={{ flexShrink: 1 }}>
              <Text className="font-display text-eyebrow uppercase text-accent">{choice.header.step}</Text>
              {choice.header.title !== words.title ? <Text className="mt-1 text-body text-bone">{choice.header.title}</Text> : null}
              {ask && short ? <Text testID="quest-advance-note" accessibilityLabel={note ?? undefined} className="mt-1 text-label text-muted">{ask}</Text> : null}
              <ScrollView style={{ flexShrink: 1, marginTop: (short || !note ? 4 : 2) * s - ringRoom(s), marginHorizontal: ringScroll(s).style.marginHorizontal }} contentContainerStyle={ringScroll(s).content} showsVerticalScrollIndicator={false}>
                {told && !short ? <Text testID="quest-advance-note" accessibilityLabel={note ?? undefined} className="mb-2 text-label text-muted">{told}</Text> : null}
                {tiles.map((tile) => {
                  const source = tile.code ? picture(tile.code) : null;
                  const readId = tile.readId;
                  return (
                    <Tile
                      key={tile.id}
                      surface="night"
                      label={tile.label}
                      detail={tile.detail}
                      stats={tile.stats}
                      selected={marks.has(tile.id)}
                      dense={short}
                      testID={`quest-advance-option-${tile.id}`}
                      leading={tile.code && source ? <CardImage source={source} recyclingKey={`${tile.code}:advance`} width={32 * s} height={44 * s} /> : null}
                      onPress={() => choice.onTile(tile.id)}
                      onLongPress={readId ? () => onRead(readId) : null}
                    />
                  );
                })}
                {splits && short && mapMode ? <Text testID="quest-advance-printed" className="mt-1 text-label text-muted">{printed}</Text> : null}
                {short && reads ? <Text className="mt-1 text-label text-muted">{w.qaReadHint}</Text> : null}
              </ScrollView>
              {!short && reads ? <Text className="mt-1 text-label text-muted">{w.qaReadHint}</Text> : null}
              <View className="mt-2">
                <DockButtons key={choice.resetKey} dock={choice.dock} picked={choice.picked} onButton={choice.onButton} />
              </View>
            </View>
          ) : (
            <View className="mt-4">
              {/* One button, so focus stays on it when Turn to side B becomes Begin, Continue or Progress; a tap during the turn does nothing. */}
              <ControlSlotContext.Provider value={wide && !shortWindow ? "page" : "parent"}>
                <PrimaryButton
                  label={turning ? w.advanceTurn : button.label}
                  testID={turning ? "quest-advance-turn" : "quest-advance-progress"}
                  accessibilityHint={turning ? w.qaTurnHint : button.hint}
                  onPress={turning ? turnOver : settled ? onProgress : ignore}
                />
              </ControlSlotContext.Provider>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  column: { alignItems: "center", justifyContent: "center" },
});
