// The choice (docs/design-system-table.md, Choice tray; phase 21): a choice whose options are not all whole cards on the table opens
// its options as rows in the command column, in the dock's own space above the numbers and buttons. The rows have no plate: words on
// the column's fade, a 12 pt accent wash on the one picked. The dock's title asks the question (table-dock.tsx), so there is no count
// above them; the count stays in the title's spoken label. The readout, the refusal and the buttons are the dock's, once, under the
// rows. A row is picked like a card on the table (the same pick, table-choice.ts); a long press on a card's row shows it large. A tap
// outside folds it (use-table-choice.ts).
import { useContext, useRef, useState, type RefObject } from "react";
import { useWindowDimensions, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

import { CardImage } from "../../ui/card-image.tsx";
import { cardCorner } from "../../ui/card-corner.ts";
import { ringRoom, ringScroll } from "../../ui/focus-ring-style.ts";
import { useWords } from "../../ui/words/index.ts";
import { detailLines, LIST_PICTURE, LIST_PICTURE_SMALL, moreBelow, smallPictures, trayRoom } from "./dock/budget.ts";
import { RowsRoom } from "./dock/rows-room.ts";
import { dropShadowOf } from "../../ui/surfaces.ts";
import { IconValue } from "../../ui/game-icon.tsx";
import { PlaceGlyph } from "../dream-chaser/island-glyph.tsx";
import { useOpenMotion } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import { CONTROL_RADIUS } from "../../ui/radius.ts";
import { Tile } from "./sheet-paper.tsx";
import type { Sheet, Unavailable } from "./sheet-types.ts";
import type { PictureSource } from "../canvas/table-canvas-types.ts";
import { shareFor, type Choice } from "./table-choice.ts";
import { useHeld } from "./tray-frame.tsx";
import { shareHint, shareValue, tileAction, tileRole, trayTiles, type TrayTile } from "./tray-logic.ts";
import { useReaderMode } from "../../ui/screen-reader.ts";
import { withAlphaHex } from "../../ui/tokens.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";

// A card's picture beside its row: the table's card, 51 by 71, or 36 by 50 on a phone, times the UI scale (dock/budget.ts, smallPictures; docs/design-system-table.md, Choice tray).
// Its corners are rounded like the card screen's picture (card-image.tsx); a picked card's picture wears the accent ring it wears on the table.
const cardBox = (small: boolean, s: number) => {
  const box = small ? LIST_PICTURE_SMALL : LIST_PICTURE;
  return { width: box.w * s, height: box.h * s };
};
// The rows enter this far up (MOTION.trayEnter).
const RISE = 16;

// What the rows' scroll view last measured; `measure` folds one reading in and answers whether rows lie below.
type Measured = { viewport: number; content: number; y: number };
function measure(held: RefObject<Measured>, reading: Partial<Measured>): boolean {
  held.current = { ...held.current, ...reading };
  return moreBelow(held.current.viewport, held.current.content, held.current.y);
}

// The foreseen damage of a defender, as a pill; threat red when the card would be destroyed.
// A row's leading mark: a travel row on the Island Map shows the glyph of its place (island-glyph.tsx) beside the card picture.
function TileLead({ tile, source, small, picked, s }: { tile: TrayTile; source: PictureSource | null; small: boolean; picked: boolean; s: number }) {
  const t = useTableTokens();
  const box = cardBox(small, s);
  return (
    <View className="flex-row items-center" style={{ gap: 6 * s }}>
      {tile.place ? <PlaceGlyph mark={tile.place} surface="night" /> : null}
      {tile.code && source ? (
        <View style={{ ...box, borderRadius: cardCorner(box.width, box.height), boxShadow: picked ? `0 0 0 2px ${t.accent}` : dropShadowOf(t, 3, 8, 0.8) }}>
          <CardImage source={source} recyclingKey={`${tile.code}:tray`} {...box} />
        </View>
      ) : null}
    </View>
  );
}

function DamagePill({ mark }: { mark: NonNullable<TrayTile["mark"]> }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View
      className="flex-row items-center px-2"
      style={{ borderRadius: CONTROL_RADIUS, backgroundColor: mark.danger ? t.threatEdge : withAlphaHex(t.bone, 0.08), minHeight: 24 * s }}
    >
      <IconValue name={mark.icon} value={String(mark.value)} word={mark.danger ? "Destroying damage" : "Damage"} tint="bone" size={14 * s} textClass="font-display text-label text-bone" />
    </View>
  );
}

// An option the rules refuse now: its name and the reason in faint, on no plate. Text, not a choice.
function RefusedTile({ item, dense }: { item: Unavailable; dense: boolean }) {
  return (
    <View testID={`sheet-unavailable-${item.id}`} accessible accessibilityLabel={`${item.label}. ${item.reason}`} className={`${dense ? "mb-1" : "mb-1.5"} px-2 py-0.5`}>
      <Text className="text-label font-medium text-muted">
        {item.label}
        <Text className="text-faint">{` · ${item.reason}`}</Text>
      </Text>
    </View>
  );
}

/**
 * The rows, drawn inside the dock between its words and its buttons. `open` false leaves them with the exit motion, showing what they
 * last held. `picture` is a card's picture by code (or null: the row then shows its name alone); `onRead` shows a card large.
 */
export function ChoiceTray({
  open,
  sheet,
  choice,
  picture,
  dense,
  onTile,
  onRead,
  onStep,
  refusedRows,
  limitLine,
}: {
  open: boolean;
  sheet: Sheet;
  choice: Choice;
  picture: (code: string) => PictureSource | null;
  // A short phone (under 400 pt tall): rows on one line.
  dense: boolean;
  onTile: (id: string) => void;
  onRead: ((cardId: string) => void) | null;
  // A screen reader's increment or decrement action on a share row (use-table-choice.ts, onStep); a touch never calls it.
  onStep?: ((id: string, delta: 1 | -1) => void) | null;
  // Rows of the sheet the rules refuse now (a commit's allies past the limit): listed as refused, not as choices.
  refusedRows?: readonly Unavailable[];
  // The limit a commit holds and the count picked, a line above the rows.
  limitLine?: string | null;
}) {
  const s = useUiScale();
  const w = useWords();
  // A phone screen reader hears each row as a radio, a checkbox, a button or an adjustable share (tray-logic.ts, tileRole); no one else does.
  const reader = useReaderMode();
  // A phone draws the small picture, and the rows keep one row of it (dock/budget.ts; the dock budgets its words against the same).
  const { height: screenHeight, fontScale } = useWindowDimensions();
  const small = smallPictures(screenHeight, s);
  // On a dense dock a row's printed line keeps the lines the rows' room holds (dock/budget.ts, detailLines), so no row is cut mid-line at the foot.
  const room = useContext(RowsRoom);
  // The rows scroll when they outgrow the room: a fade at their foot says that more lie below (dock/budget.ts, moreBelow). Only that answer is state, so a scroll that does not change it renders nothing.
  const measured = useRef<Measured>({ viewport: 0, content: 0, y: 0 });
  const [more, setMore] = useState(false);
  const t = useTableTokens();
  const detailCap = room > 0 ? detailLines(room, fontScale) : undefined;
  const { progress, leaving } = useOpenMotion(open, MOTION.trayEnter, MOTION.trayLeave);
  const motion = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ translateY: (1 - progress.get()) * RISE * s }] }));
  const shown = useHeld(open ? sheet : null) ?? sheet;
  const picked = useHeld(open ? choice : null) ?? choice;
  const refusedHere = new Set((refusedRows ?? []).map((item) => item.id));
  const tiles = trayTiles(shown).filter((tile) => !refusedHere.has(tile.id));
  const marks = new Set(picked.ids);
  const refused = [...(shown.kind === "pick" ? (shown.unavailable ?? []) : []), ...(refusedRows ?? [])];
  if (!open && !leaving) return null;
  return (
    // Clipped at the title's foot: a row scrolled up never passes under the title. The clip stands a ring's room outside the rows (ringScroll's margins are on this view, its padding on the scroll content), so a focused row's ring is inside it.
    <Animated.View testID="sheet" collapsable={false} pointerEvents={open ? "auto" : "none"} style={[{ flexShrink: 1, minHeight: 0, overflow: "hidden", ...ringScroll(s).style }, motion]}>
      {/* The rows' focus ring has room inside the clip (ringScroll); the margins take that room back, and trayRoom's row is counted from under it. */}
      {/* The gesture handler's scroll view, not React Native's: on Android a touch on a row's transparent part otherwise passes through to
          the table canvas under the command column, whose drag (6 pt) starts before the list scrolls and cancels it. Its own handler
          makes the list the touch's target, so a swipe on the rows scrolls them and a tap still picks one. */}
      <ScrollView style={{ flexGrow: 0, flexShrink: 1, minHeight: tiles.length > 0 ? trayRoom(small, fontScale) * s + ringRoom(s) : 0 }} contentContainerStyle={ringScroll(s).content} showsVerticalScrollIndicator={false} nestedScrollEnabled scrollEventThrottle={32} onLayout={(event) => setMore(measure(measured, { viewport: Math.round(event.nativeEvent.layout.height) }))} onContentSizeChange={(_width, height) => setMore(measure(measured, { content: Math.round(height) }))} onScroll={(event) => setMore(measure(measured, { y: Math.round(event.nativeEvent.contentOffset.y) }))}>
        {limitLine ? (
          <View testID="sheet-limit" accessible accessibilityLabel={limitLine} className={`${dense ? "mb-1" : "mb-1.5"} px-2 py-0.5`}>
            <Text className="text-label font-medium text-bone">{limitLine}</Text>
          </View>
        ) : null}
        {tiles.map((tile) => {
          const share = shareFor(shown, picked, tile.id);
          const readId = tile.readId;
          const source = tile.code ? picture(tile.code) : null;
          const mark = tile.mark;
          const selected = shown.kind === "distribute" ? share > 0 : marks.has(tile.id);
          return (
            <Tile
              key={tile.id}
              surface="night"
              dense={dense && tile.detail == null}
              label={shown.kind === "distribute" ? `${tile.label} · ${share}` : tile.label}
              detail={tile.detail}
              detailLines={detailCap}
              stats={tile.stats}
              selected={selected}
              testID={shown.kind === "trigger" ? `sheet-trigger-${tile.id.split("|")[0] ?? tile.id}` : tile.look != null ? `sheet-look-${tile.id}` : `sheet-option-${tile.id}`}
              leading={tile.place || (tile.code && source) ? <TileLead tile={tile} source={source} small={small} picked={selected} s={s} /> : null}
              trailing={mark ? <DamagePill mark={mark} /> : null}
              said={mark ? `${mark.danger ? "destroyed" : "damage"} ${mark.value}` : ""}
              // A card the Sailing test looked at is no choice: a tap opens it large, as a long press does.
              onPress={() => (tileAction(tile) === "read" ? (onRead && readId ? onRead(readId) : undefined) : onTile(tile.id))}
              hint={tile.look != null ? w.trayShowsCard : reader && shown.kind === "distribute" ? shareHint(shown, picked.shares, tile.id) : undefined}
              detailSpoken={tile.look == null}
              reader={reader ? { role: tileRole(shown), checks: tileRole(shown) === "radio" || tileRole(shown) === "checkbox", ...(shown.kind === "distribute" ? { name: tile.label, value: { min: 0, ...shareValue(shown, picked.shares, tile.id) }, onStep: (delta: 1 | -1) => onStep?.(tile.id, delta) } : {}) } : undefined}
              onLongPress={onRead && readId ? () => onRead(readId) : null}
            />
          );
        })}
        {refused.map((item) => (
          <RefusedTile key={item.id} item={item} dense={dense} />
        ))}
      </ScrollView>
      {more ? (
        <View testID="sheet-more" pointerEvents="none" accessible={false} importantForAccessibility="no" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 24 * s, alignItems: "center", justifyContent: "flex-end", backgroundImage: `linear-gradient(180deg, ${withAlphaHex(t.night, 0)} 0%, ${withAlphaHex(t.night, 0.92)} 100%)` }}>
          {/* A chevron down says the list scrolls: a fade alone reads as a row cut by the readout under it. */}
          <View style={{ width: 9 * s, height: 9 * s, marginBottom: 7 * s, borderRightWidth: 2, borderBottomWidth: 2, borderColor: t.bone, transform: [{ rotate: "45deg" }] }} />
        </View>
      ) : null}
    </Animated.View>
  );
}
