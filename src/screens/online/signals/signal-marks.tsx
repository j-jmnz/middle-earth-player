// The other player's marks and this player's prepared answer, drawn over the table's canvas (docs/design-system-table.md, Live signals). They are views over the canvas, not Skia drawing: the canvas records its whole
// scene on every commit, and a signal arrives up to ten times a second, so a mark moves a few views and the canvas stays as it is. The other player's are in the colour Settings names (blue `spirit` unless changed: mark-colors.ts); this player's own pick keeps its silver ring.
// The ring and the chip take no touch except a Point's chip, which a tap sends away. Reduced motion: a Point holds a steady glow, a ghost jumps to its point.
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useStore } from "zustand";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import type { Rect } from "../../../play/layout/layout";
import { PREPARED_MARK } from "../../../play/words/online/signals";
import { useMotionScale } from "../../../ui/motion-run";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { tableSettings } from "../../../ui/table-settings";
import { useTheme } from "../../../ui/theme";
import { markColors } from "./mark-colors";
import { useUiScale } from "../../../ui/ui-scale";
import { chipSize, TAP_H } from "./chip-place";
import type { Mark } from "./marks-of";
/** How long one beat of a Point's glow lasts, in ms, at the normal speed; it beats three times. */
const BEAT_MS = 420;
/** How long a ghost takes to reach the next point, in ms: about one sample of the other player's drag. */
const FOLLOW_MS = 100;

export type OwnMark = { key: string; rect: Rect; box: Rect };

/**
 * A label chip drawn in `box`, the box the placer checked (chip-place.ts), at every UI scale: one line, or two when the label is longer than the chip's cap. A chip a tap sends away has a 44 pt target (the box taller by its hit
 * slop); every other chip takes no touch.
 */
function Chip({ id, label, box, onPress, fill, ink }: { id: string; label: string; box: Rect; onPress?: () => void; fill: string; ink: string }) {
  const s = useUiScale();
  const { lines } = chipSize(label, s);
  const slop = Math.max(0, (TAP_H - box.h) / 2);
  const body = (
    <View style={{ backgroundColor: fill, borderRadius: 11 * s, paddingHorizontal: 10 * s, width: box.w, height: box.h, justifyContent: "center" }}>
      <Text className="text-label font-semibold" style={{ color: ink }} numberOfLines={lines}>
        {label}
      </Text>
    </View>
  );
  return (
    <View pointerEvents={onPress ? "box-none" : "none"} style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h }}>
      {onPress ? (
        <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={{ top: slop, bottom: slop }}>
          {body}
        </Pressable>
      ) : (
        <View testID={id} accessible accessibilityLabel={label}>
          {body}
        </View>
      )}
    </View>
  );
}

/** The ring of a mark. A Point glows three beats and stays lit; reduced motion holds it lit. */
function Ring({ id, rect, color, dashed, beat }: { id: string; rect: Rect; color: string; dashed?: boolean; beat: boolean }) {
  const s = useUiScale();
  const scale = useMotionScale();
  const glow = useSharedValue(1);
  useEffect(() => {
    if (!beat || scale === 0) return;
    glow.set(withRepeat(withSequence(withTiming(0.35, { duration: BEAT_MS * scale }), withTiming(1, { duration: BEAT_MS * scale })), 3, false));
    return () => cancelAnimation(glow);
  }, [beat, scale, glow]);
  const style = useAnimatedStyle(() => ({ opacity: glow.get() }));
  return (
    <Animated.View
      testID={id}
      pointerEvents="none"
      style={[{ position: "absolute", left: rect.x - 3, top: rect.y - 3, width: rect.w + 6, height: rect.h + 6, borderRadius: 9 * s, borderWidth: 2.5 * s, borderColor: color, borderStyle: dashed ? "dashed" : "solid", boxShadow: beat ? `0 0 14px ${color}` : undefined }, style]}
    />
  );
}

/** The card a drag carries, as a faint card-sized ghost that follows the point and leans a little. */
function Ghost({ mark, color, fill, ink }: { mark: Extract<Mark, { kind: "ghost" }>; color: string; fill: string; ink: string }) {
  const s = useUiScale();
  const scale = useMotionScale();
  const x = useSharedValue(mark.x);
  const y = useSharedValue(mark.y);
  useEffect(() => {
    x.set(scale === 0 ? mark.x : withTiming(mark.x, { duration: FOLLOW_MS }));
    y.set(scale === 0 ? mark.y : withTiming(mark.y, { duration: FOLLOW_MS }));
    return () => {
      cancelAnimation(x);
      cancelAnimation(y);
    };
  }, [mark.x, mark.y, scale, x, y]);
  const style = useAnimatedStyle(() => ({ left: x.get() - mark.w / 2, top: y.get() - mark.h / 2, transform: [{ rotate: scale === 0 ? "0deg" : "-4deg" }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", width: mark.w, height: mark.h, borderRadius: 7 * s, borderWidth: 2 * s, borderColor: color, backgroundColor: `${color}33` }, style]} />
      <Chip id="signal-ghost" label={mark.label} box={mark.box} fill={fill} ink={ink} />
    </>
  );
}

export function SignalMarks({ marks, own, frame, onDismiss }: { marks: readonly Mark[]; own: readonly OwnMark[]; frame: { width: number; height: number }; onDismiss: (seat: 0 | 1) => void }) {
  const t = useTableTokens();
  const theme = useTheme();
  const option = useStore(tableSettings, (state) => state.settings.markColor);
  const { ring, fill, ink } = markColors(t, option, theme === "light");
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0, width: frame.width, height: frame.height }}>
      {own.map((mark) => (
        <View key={mark.key} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }}>
          <Ring id="signal-own-ring" rect={mark.rect} color={t.bone} dashed beat={false} />
          <Chip id="signal-prepared" label={PREPARED_MARK} box={mark.box} fill={t.night} ink={t.bone} />
        </View>
      ))}
      {marks.map((mark) => {
        if (mark.kind === "ring") return (
          <View key={mark.key} pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0 }}>
            <Ring id={mark.point !== null ? "signal-point-ring" : "signal-ring"} rect={mark.rect} color={ring} beat={mark.point !== null} />
            <Chip id={mark.point !== null ? "signal-point-chip" : "signal-chip"} label={mark.label} box={mark.box} fill={fill} ink={ink} onPress={mark.point !== null ? () => onDismiss(mark.seat) : undefined} />
          </View>
        );
        if (mark.kind === "spot") return (
          <View key={mark.key} pointerEvents="box-none" style={{ position: "absolute", left: 0, top: 0 }}>
            <Ring id="signal-spot-ring" rect={mark.rect} color={ring} beat />
            <Chip id="signal-spot-chip" label={mark.label} box={mark.box} fill={fill} ink={ink} onPress={() => onDismiss(mark.seat)} />
          </View>
        );
        // The armed button: a small sign at the canvas's right edge, beside the dock where the button is, kept clear of the cards. It takes no touch.
        if (mark.kind === "armed") return <Chip key={mark.key} id="signal-armed" label={mark.label} box={mark.box} fill={fill} ink={ink} />;
        if (mark.kind === "ghost") return <Ghost key={mark.key} mark={mark} color={ring} fill={fill} ink={ink} />;
        return <Chip key={mark.key} id="signal-tag" label={mark.label} box={mark.box} fill={fill} ink={ink} />;
      })}
    </View>
  );
}
