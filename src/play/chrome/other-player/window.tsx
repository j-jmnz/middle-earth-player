// The other player's window in two-handed play (docs/design-system-table.md, The other player's window): a small panel over the table with that player's threat, the size of their hand, the enemies engaged
// with them and their characters, opened by the icon beside their dial (window-icon.tsx). It never opens by itself, moves by a drag from any point (use-window-drag.ts) and stays until the X, the icon or
// Back closes it. A tap on a card picks it while the open choice can use it, through the same tap as a card on the table, else it shows the card large. While a choice can use a card of theirs the window opens
// short, with those cards alone. It is a view: the seat asked, the picks and the dock stay the acting player's.
import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, useWindowDimensions, View, type ViewStyle } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { useStore } from "zustand";

import { seatDialLimit, threatMeter } from "../../readouts/threat-level.ts";
import { avatarStats } from "../../cards/avatar/avatar-stats.ts";
import { pictureKey } from "../../canvas/picture-key.ts";
import type { PictureSource } from "../../canvas/table-canvas-types.ts";
import { optionLabel, type OtherChoice } from "../../choice/other/other-choice.ts";
import { windowStat } from "../../choice/other/seats.ts";
import type { TableChoice } from "../../choice/use-table-choice.ts";
import type { SheetNames } from "../../choice/sheet-types.ts";
import { handSize } from "../../store/peek.ts";
import { hidesFace } from "../../store/selectors.ts";
import type { ReduceContext, TableStore } from "../../store/store.ts";
import { peekTo } from "../../store/use-peek.ts";
import { ArcRing } from "../../../ui/arc-ring.tsx";
import { CrossMark, TextButton } from "../../../ui/buttons.tsx";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { noticeSurface } from "../../../ui/surfaces.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { textSize, TOUCH_FLOOR, touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useSizeClass } from "../../../ui/use-size-class.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import { useWindowDrag } from "./use-window-drag.ts";
import { WindowCard } from "./window-card.tsx";
import { useWindowFocus } from "./window-focus.ts";
import { lookOf, startPlace, tableArea, TEXT_GROWS, textGrowth, WINDOW_PAD, windowPlan, type Bounds, type Column, type WindowLook } from "./window-plan.ts";
import { closeOtherWindow, otherWindow, showAllCards } from "./window-store.ts";

// Opaque: the cards of the table under it would show through its names.
const FILL = 1;
// The grab bar's target, wider than the bar and as tall as a target; the cards lie over its foot.
const GRAB = 64;
const RADIUS = 14;
// The room between the dial's column and the cards.
const SIDE_GAP = 6;
const DOTS = [0, 1, 2, 3, 4, 5];

export type OtherWindowProps = {
  store: TableStore;
  ctx: ReduceContext;
  choice: TableChoice;
  names: SheetNames;
  picture: (key: string) => PictureSource | null;
  // The screen inside its insets (the window may be dragged over the bar), the bar's foot, and the dock's column.
  bounds: Bounds;
  barBottom: number;
  column: Column;
  onPreview: (cardId: string) => void;
};

/** The window while it is open and there is another player; nothing at any other table. `hidden`: a peek or a spotlight stands over the table, and the window comes back after it. */
export function OtherPlayerWindow({ hidden, ...props }: OtherWindowProps & { hidden: boolean }) {
  const open = useStore(otherWindow, (state) => state.open);
  // Leaving the table closes the window, so the next table opens without one.
  useEffect(() => closeOtherWindow, []);
  const other = props.choice.other;
  if (!open || hidden || other?.seat == null) return null;
  return <WindowPanel {...props} seat={other.seat} other={other} />;
}

function WindowPanel({ store, ctx, choice, names, picture, bounds, barBottom, column, onPreview, seat, other }: OtherWindowProps & { seat: number; other: OtherChoice }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const look = lookOf(useSizeClass().short);
  const game = useStore(store, (state) => state.game);
  const onlyAt = useStore(otherWindow, (state) => state.only);
  const { fontScale } = useWindowDimensions();
  const panel = useRef<ComponentRef<typeof View>>(null);
  useWindowFocus(panel);
  const hot = new Set(other.hot);
  const short = hot.size > 0 && onlyAt === choice.sheet.key;
  const only = (ids: readonly string[]) => (short ? ids.filter((id) => hot.has(id)) : ids);
  const area = tableArea({ bounds, barBottom, column });
  const room = { width: area.right - area.left - 2 * WINDOW_PAD, height: area.bottom - area.top - WINDOW_PAD };
  const text = textGrowth(fontScale);
  const whole = windowPlan({ ...other.cast, room, look, foot: false, text, s });
  const plan = short ? windowPlan({ enemies: only(other.cast.enemies), characters: only(other.cast.characters), room, look, foot: true, text, s }) : whole;
  const size = { width: plan.width, height: plan.height };
  const drag = useWindowDrag({ start: startPlace(size, { bounds, barBottom, column, tallest: whole.height }), size, bounds, corners: area });
  // Picked as a row of the tray is: a tap on the table may open the attachments of an avatar first, and the window draws none.
  const press = (id: string) => drag.pressed(() => (hot.has(id) ? choice.onTile(id) : onPreview(id)));
  const hold = (id: string) => drag.pressed(() => onPreview(id));
  // The table itself draws every card the window has no room for.
  const showTable = () => drag.pressed(() => peekTo(store, seat));
  const last = plan.rows.length - 1;
  const more = plan.hidden > 0 ? <MoreCell key="more" count={plan.hidden} hint={w.opShow({ player: seat + 1 })} look={look} width={plan.cell} onPress={showTable} /> : null;
  return (
    <GestureDetector gesture={drag.gesture}>
      <Animated.View ref={panel} tabIndex={-1} testID="other-window" role="group" accessibilityLabel={w.opTitle({ player: seat + 1 })} style={[{ position: "absolute", left: 0, top: 0, width: size.width, height: size.height, borderRadius: RADIUS * s, borderWidth: 1, borderColor: t.muted, ...noticeSurface(FILL, t) }, drag.style]}>
        {look.close > 0 ? <GrabMark /> : <GrabBar label={w.opMove} onPress={() => drag.pressed(drag.toCorner)} />}
        <View style={{ position: "absolute", top: look.head * s, left: WINDOW_PAD * s, width: look.side * s }}>
          <SeatColumn seat={seat} threat={game.seats[seat]?.threat ?? 0} limit={seatDialLimit(game, seat)} hand={handSize(game, seat)} look={look} onPress={showTable} />
        </View>
        <View style={{ position: "absolute", top: look.head * s, left: (WINDOW_PAD + look.side) * s }}>
          {plan.rows.map((row, at) => (
            <View key={`${row.kind}:${row.ids[0] ?? ""}`} style={{ flexDirection: "row" }}>
              {row.ids.map((id) => {
                const card = game.cards[id];
                return (
                  <WindowCard
                    key={id}
                    id={id}
                    name={names.card(id)}
                    enemy={row.kind === "enemies"}
                    sphere={(card && !hidesFace(card) ? ctx.cards.get(card.code)?.sphere : null) ?? null}
                    stats={avatarStats(game, ctx, id)}
                    stat={windowStat(game, ctx, id, row.kind === "enemies")}
                    mark={choice.highlight.marks.get(id) ?? null}
                    says={optionLabel(choice.sheet, id)}
                    picture={card && !hidesFace(card) ? picture(pictureKey(card)) : null}
                    look={look}
                    width={row.kind === "enemies" ? plan.enemyCell : plan.cell}
                    hot={hot.has(id)}
                    picked={choice.highlight.picked.get(id) ?? 0}
                    onPress={press}
                    onHold={hold}
                  />
                );
              })}
              {at === last ? more : null}
            </View>
          ))}
        </View>
        {short ? (
          <View style={{ position: "absolute", left: (WINDOW_PAD + 4) * s, right: WINDOW_PAD * s, bottom: 2 * s, height: touch(s, TOUCH_FLOOR), flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 * s }}>
            <Text testID="other-window-line" className="text-label" maxFontSizeMultiplier={TEXT_GROWS} style={{ flexShrink: 1, color: t.turn }}>
              {w.opHere({ count: hot.size })}
            </Text>
            <TextButton label={w.opAll} testID="other-window-all" small onPress={() => drag.pressed(showAllCards)} />
          </View>
        ) : null}
        <CloseCross label={w.opClose({ player: seat + 1 })} onPress={() => drag.pressed(closeOtherWindow)} />
        {look.close > 0 ? <MoveButton label={w.opMove} onPress={() => drag.pressed(drag.toCorner)} /> : null}
      </Animated.View>
    </GestureDetector>
  );
}

// The bar that says the window can be moved. In the large window it is a button in the room over the cards: a click or a key on it moves the window to the next corner, so a drag is not the only way.
function GrabBar({ label, onPress }: { label: string; onPress: () => void }) {
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable {...ring.props} testID="other-window-grab" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ position: "absolute", top: 0, left: "50%", marginLeft: (-GRAB / 2) * s, width: GRAB * s, height: touch(s, TOUCH_FLOOR), alignItems: "center" }}>
      <GrabMark ring={ring.style} />
    </Pressable>
  );
}

// The short window's cards leave no room under the bar for a target, so there the bar is a mark alone and the button stands under the X (MoveButton).
function GrabMark({ ring }: { ring?: ViewStyle }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View style={{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", pointerEvents: "none" }}>
      <View style={{ marginTop: 5 * s, width: 36 * s, height: 4 * s, borderRadius: 2 * s, backgroundColor: t.faint, ...ring }} />
    </View>
  );
}

// The short window's move button: six dots, the mark of a thing that is dragged.
function MoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const box = touch(s, TOUCH_FLOOR);
  return (
    <Pressable {...ring.props} testID="other-window-grab" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ position: "absolute", top: box, right: 0, width: box, height: box }}>
      {({ pressed }) => (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: RADIUS * s, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent", ...ring.style }}>
          <View style={{ width: 14 * s, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4 * s }}>
            {DOTS.map((dot) => (
              <View key={dot} style={{ width: 4 * s, height: 4 * s, borderRadius: 2 * s, backgroundColor: t.muted }} />
            ))}
          </View>
        </View>
      )}
    </Pressable>
  );
}

function CloseCross({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const box = touch(s, TOUCH_FLOOR);
  return (
    <Pressable {...ring.props} testID="other-window-close" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ position: "absolute", top: 0, right: 0, width: box, height: box }}>
      {({ pressed }) => (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: RADIUS * s, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent", ...ring.style }}>
          <CrossMark color={t.bone} />
        </View>
      )}
    </Pressable>
  );
}

// The player's threat dial, their label and the size of their hand. A tap shows their whole table, as a tap on the dial in the top bar does.
function SeatColumn({ seat, threat, limit, hand, look, onPress }: { seat: number; threat: number; limit: number | undefined; hand: number; look: WindowLook; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing();
  return (
    <Pressable
      {...ring.props}
      testID="other-window-dial"
      accessibilityRole="button"
      accessibilityLabel={`${w.opDial({ player: seat + 1, threat })}, ${w.opHand} ${hand}`}
      accessibilityHint={w.opShow({ player: seat + 1 })}
      onPress={onPress}
      style={{ width: (look.side - SIDE_GAP) * s, minHeight: touch(s, TOUCH_FLOOR) }}
    >
      <View style={{ alignItems: "center", ...ring.style }}>
        <ArcRing size={look.dial * s} stroke={3 * s} parts={[{ key: "threat", share: threatMeter(threat, limit), color: t.threat }]} track={withAlphaHex(t.threat, 0.16)}>
          <Text className="font-display" maxFontSizeMultiplier={1} style={{ fontSize: 17 * s, lineHeight: 21 * s, color: t.bone }}>
            {String(threat)}
          </Text>
        </ArcRing>
        <Text className="text-label text-bone" maxFontSizeMultiplier={TEXT_GROWS}>{`P${seat + 1}`}</Text>
        <Text className="text-label text-muted" numberOfLines={1} maxFontSizeMultiplier={TEXT_GROWS}>{`${w.opHand} ${hand}`}</Text>
      </View>
    </Pressable>
  );
}

// The cards the room cannot hold, counted: a tap shows that player's whole table.
function MoreCell({ count, hint, look, width, onPress }: { count: number; hint: string; look: WindowLook; width: number; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing();
  return (
    <Pressable {...ring.props} testID="other-window-more" accessibilityRole="button" accessibilityLabel={w.opMore({ count })} accessibilityHint={hint} onPress={onPress} style={{ width, alignItems: "center" }}>
      <View style={{ width: look.portrait * s, height: look.portrait * s, borderRadius: (look.portrait / 2) * s, borderWidth: s, borderColor: t.hairline, alignItems: "center", justifyContent: "center", ...ring.style }}>
        <Text className="font-semibold" maxFontSizeMultiplier={1} style={{ fontSize: textSize(s, 14), lineHeight: 18 * s, color: t.bone }}>
          {`+${count}`}
        </Text>
      </View>
    </Pressable>
  );
}
