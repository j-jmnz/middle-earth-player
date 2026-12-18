// A feat's badge shown large (docs/design-system-feats.md, The enlarged badge): a tap on the badge of a feat's sheet opens it over the sheet, as a card is enlarged at the table (src/play/cards/card-preview.tsx):
// the same scrim, spring in and quick tween out. The badge grows from its place on the sheet to most of the screen's short side, with the feat's name under it. A tap anywhere, Back or the reader's escape
// gesture closes it. With reduced motion there is no zoom: a short fade. On Dark the picture has the bone edge and no seat; on Light a picture that reads on the ground has none either and the others keep their seat
// with the corner scaled to the size (`readsBare`). A feat not earned is dimmed the same way. The picture is the 384 px file (512 px with the edge), so no new file is made.
import { useCallback, useEffect, useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import type { Feat } from "../../campaign/feats/catalogue";
import { springConfig, timing, useMotionScale } from "../../ui/motion-run";
import { MOTION } from "../../ui/motion-tokens";
import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { useUiScale } from "../../ui/ui-scale";
import { useOpenFocus } from "../../ui/use-open-focus";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { badgeAt, enlargedSide, NAME_BLOCK, notifiesClose, seatRadius, startOf, type Place } from "./enlarge-model";
import { FeatPicture, readsBare } from "./picture";
import { featName, sheetEyebrow, sheetTitleLabel } from "./words";

/** The scrim's strength: a little over the card preview's 0.82, since the sheet's own badge stands right under the name. */
const SCRIM = 0.9;

export function EnlargedBadge({ feat, earned, from, closeRef, onClose }: { feat: Feat; earned: boolean; from: Place; closeRef: { current: (() => void) | null }; onClose: () => void }) {
  const w = useWords();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = useMotionScale();
  const s = useUiScale();
  const t = useTableTokens();
  const light = useTheme() === "light";
  // The name and the state under the badge take their room off the height first, so they never reach the bottom edge.
  const below = (NAME_BLOCK + (NAME_BLOCK - 14) * (Math.max(1, screen.fontScale) - 1)) * s;
  const side = enlargedSide(screen.width - insets.left - insets.right, screen.height - insets.top - insets.bottom, below);
  const bare = light && readsBare(feat.tier, "ground", !earned);
  const progress = useSharedValue(0);
  // Where the badge starts, set when it is laid out; it is shown from then on.
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const k = useSharedValue(1);
  const ready = useSharedValue(false);
  const placed = useRef(false);
  const mounted = useRef(true);
  const pictureRef = useRef<ComponentRef<typeof View>>(null);
  // A reader's focus goes to the large picture, which says what the sheet's title says.
  useOpenFocus(pictureRef, feat.id);

  const place = (event: LayoutChangeEvent) => {
    if (placed.current) return;
    placed.current = true;
    const box = event.nativeEvent.layout;
    const start = startOf(from, { cx: box.x + box.width / 2, cy: box.y + side / 2, side });
    dx.set(start.dx);
    dy.set(start.dy);
    k.set(start.k);
    ready.set(true);
    // Reduced motion: a short fade and no zoom. Otherwise the card preview's spring.
    if (scale === 0) progress.set(withTiming(1, timing(MOTION.toastIn, 1)));
    else progress.set(withSpring(1, springConfig(MOTION.previewIn, scale)));
  };

  const close = useCallback(() => {
    if (!placed.current) {
      onClose();
      return;
    }
    // The end of the animation reaches the sheet only while this is mounted (unmounting cancels the animation, which ends it unfinished).
    const settle = (finished: boolean) => {
      if (notifiesClose(finished, mounted.current)) onClose();
    };
    progress.set(withTiming(0, scale === 0 ? timing(MOTION.toastOut, 1) : timing(MOTION.previewOut, scale), (finished) => scheduleOnRN(settle, !!finished)));
  }, [progress, scale, onClose]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelAnimation(progress);
    };
  }, [progress]);

  // Back and the sheet's own close routes reach it through the ref (the sheet's `onRequestClose` sends Back here first), so one Back closes the large badge and the sheet stays.
  useEffect(() => {
    closeRef.current = close;
    return () => {
      closeRef.current = null;
    };
  }, [close, closeRef]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) * SCRIM }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) }));
  const pictureStyle = useAnimatedStyle(() => badgeAt(progress.get(), { dx: dx.get(), dy: dy.get(), k: k.get() }, ready.get(), scale === 0));

  return (
    <View testID="feat-enlarged" accessibilityViewIsModal aria-modal onAccessibilityEscape={close} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.night }, scrimStyle]} />
      {/* The scrim is a button of its own under the picture, so no control sits inside another; the wrapper over it takes a tap on no control and closes too. */}
      <Pressable testID="feat-enlarged-scrim" accessibilityRole="button" accessibilityLabel={w.a11yCloseEnlarged} onPress={close} style={StyleSheet.absoluteFill} />
      <Pressable accessible={false} tabIndex={-1} onPress={close} style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <View onLayout={place} className="items-center" style={{ gap: 14 * s, maxWidth: screen.width - 32 * s }}>
          <View ref={pictureRef} testID="feat-enlarged-picture" accessible accessibilityRole="image" accessibilityLabel={sheetTitleLabel(feat, earned, w)}>
            <Animated.View style={pictureStyle}>
              <FeatPicture id={feat.id} tier={feat.tier} size={side / s} locked={!earned} bare={bare} radius={seatRadius(side / s)} />
            </Animated.View>
          </View>
          <Animated.View style={[nameStyle, { gap: 2 * s }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <Text testID="feat-enlarged-name" className="text-center font-display text-title text-bone">
              {featName(feat, w)}
            </Text>
            <Text testID="feat-enlarged-state" className="text-center text-label text-muted">
              {sheetEyebrow(feat, earned, w)}
            </Text>
          </Animated.View>
        </View>
      </Pressable>
    </View>
  );
}
