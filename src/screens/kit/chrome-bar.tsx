// The top of a screen (docs/design-system.md, Components): the bar with Back, the title and one control, and the shade behind a
// floating bar. Re-exported by chrome.tsx.
import type { ReactNode } from "react";
import { View } from "react-native";

import { capWidth, type ColumnCap } from "../../ui/size-class";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { touch, useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { IconButton } from "./chrome-buttons";
import { usePalette } from "./palette-hook";

/**
 * The dark band that appears behind a floating NavBar once the picture under it has scrolled away, so the round buttons never
 * sit on words. It switches at one threshold, with no motion on the scroll path.
 */
export function FloatingBarShade({ shown, top }: { shown: boolean; top: number }) {
  const palette = usePalette();
  const s = useUiScale();
  if (!shown) return null;
  // Solid behind the buttons, then falling to nothing below them: no hard edge where the shade stops (user request, 2026-10-30).
  const height = top + 104 * s;
  const solid = Math.round(((top + 56 * s) / height) * 100);
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, top: 0, height, backgroundImage: `linear-gradient(180deg, ${withAlphaHex(palette.night, 0.94)} ${solid}%, ${withAlphaHex(palette.night, 0)} 100%)` }}
    />
  );
}

/**
 * The top of a screen: a round glass Back on the left, an optional title in Marcellus SC (and a muted line under it), centred, or
 * after Back beside a rail or sidebar, and one optional control on the right (the book, the gear). Back goes to the screen below; its label names that screen to a screen reader ("Back to Decks").
 */
export function NavBar({
  onBack,
  backTestID,
  backLabel,
  title,
  subtitle,
  right,
  wrap = false,
  cap,
}: {
  onBack: () => void;
  backTestID: string;
  backLabel?: string;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  // A long title or subtitle takes a second line instead of being cut off (the card-group route: "The Treachery of Rhudaur Nightmare").
  wrap?: boolean;
  // Beside a rail or sidebar, the widest the bar gets, so `right` stands at the end of the screen's column and not of the window.
  cap?: ColumnCap;
}) {
  const { size, s, rail } = useSizeClass();
  const w = useWords();
  const widest = cap != null && rail ? capWidth(size, cap, s) : null;
  // The title starts where the content does: beside a rail or sidebar it follows Back, else it is centred (docs/design-system.md, Tablets).
  const centred = wrap && !rail;
  return (
    // box-none: floating over a scrolling page, the bar takes only its buttons' touches, so the rows under its empty middle stay live.
    <View pointerEvents="box-none" className="min-h-14 flex-row items-center justify-between gap-3 py-1" style={widest == null ? undefined : { maxWidth: widest }}>
      <IconButton chevron testID={backTestID} label={backLabel == null || backLabel === w.plBack ? w.plBack : w.a11yBackTo({ name: backLabel })} onPress={onBack} />
      {title ? (
        <View className={rail ? "flex-1 items-start" : "flex-1 items-center"}>
          <Text accessibilityRole="header" numberOfLines={wrap ? 2 : 1} className={centred ? "text-center font-display text-title text-bone" : "font-display text-title text-bone"}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={wrap ? 2 : 1} className={centred ? "text-center text-label text-muted" : "text-label text-muted"}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="flex-1" />
      )}
      {right ?? <View style={{ width: touch(s, 44) }} />}
    </View>
  );
}
