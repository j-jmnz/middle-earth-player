// The banner over the canvas while the player peeks at the other seat (docs/design-system-table.md, Peeking; phase 26): a raised night
// pill across the top of the canvas that says whose area this is and who is acting, with an accent text button back to the acting seat.
// It sits on the canvas side, under the top bar and clear of the dock column, so the combat spotlight's scrim (over those two) never
// covers it. It is 36 pt tall and takes no touch of its own: only `peek-back` does (a 36 pt button with 4 pt of slop above and below,
// a 44 pt target), so the cards under the rest of the pill stay tappable and it hides as little of the staging row as it can. Both
// words are one line, at most 1.3 times the system font scale, so the pill never grows past the room the table keeps for it. It fades
// in and out over the banner tokens and snaps under reduced motion. It holds no state and sends nothing.
import { useWords } from "../../ui/words/index.ts";
import { useEffect, useMemo } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { layoutAnim, useMotionScale } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import type { PeekWords } from "../store/peek.ts";
import { textSurface } from "../../ui/surfaces.ts";
import { touchSlop, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";
import { announce } from "../../ui/announce.ts";

// Medium's sizes; the banner draws them times the UI scale (ui-scale.ts), and callers scale PEEK_TOP and PEEK_ROOM.
const PILL = 36;
/** The gap between the top bar and the pill. */
export const PEEK_TOP = 2;
/** The room the banner takes under the top bar (its gap, the pill and a gap below). */
export const PEEK_ROOM = PEEK_TOP + PILL + 4;
// The one cap on the phone's text size that stays: the pill is a fixed 36 pt slot over the staging row (PEEK_ROOM), so its two words stop growing at 1.3 times.
const SCALE = 1.3;

export function PeekBanner({ words, top, left, width, onBack }: { words: PeekWords; top: number; left: number; width: number; onBack: () => void }) {
  const scale = useMotionScale();
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const pill = PILL * s;
  // The back button is 36 pt tall at Medium with 4 pt of slop each side, a 44 pt target; at any scale its slop makes up the difference.
  const slop = touchSlop(s, pill);
  const fade = useMemo(() => ({ enter: layoutAnim(FadeIn, MOTION.bannerIn, scale), leave: layoutAnim(FadeOut, MOTION.bannerOut, scale) }), [scale]);
  // Android reads a live region on a view that has just mounted unreliably: announce on both platforms.
  useEffect(() => {
    announce(w.a11yPeekReturn({ text: words.text, back: words.back }));
  }, [words.text, words.back, w]);
  return (
    <Animated.View testID="peek-layer" entering={fade.enter} exiting={fade.leave} pointerEvents="box-none" style={{ position: "absolute", top, left, width, alignItems: "center", paddingHorizontal: 8 * s }}>
      {/* The shadow sits on an outer view: iOS clips a shadow on the view that clips its own corners. */}
      <View pointerEvents="box-none" style={{ maxWidth: "100%", borderRadius: pill / 2, backgroundColor: t.raised, shadowColor: t.night, shadowOpacity: 0.9, shadowRadius: 12 * s, shadowOffset: { width: 0, height: 4 * s }, elevation: 8 }}>
        <View testID="peek-banner" pointerEvents="box-none" style={{ height: pill, flexDirection: "row", alignItems: "center", borderRadius: pill / 2, paddingLeft: 16 * s, paddingRight: 2 * s }}>
          <Text testID="peek-text" numberOfLines={1} maxFontSizeMultiplier={SCALE} className="pointer-events-none shrink text-label text-bone">
            {words.text}
          </Text>
          <Pressable
            testID="peek-back"
            collapsable={false}
            accessibilityRole="button"
            accessibilityLabel={words.back}
            hitSlop={{ top: slop, bottom: slop }}
            onPress={onBack}
            className="shrink-0 justify-center"
          >
            {/* The fill is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
            {({ pressed }) => (
              <View className="items-center justify-center rounded-control px-3" style={{ height: 36 * s, ...textSurface(pressed, t) }}>
                <Text numberOfLines={1} maxFontSizeMultiplier={SCALE} className="text-label font-medium text-accent">
                  {words.back}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}
