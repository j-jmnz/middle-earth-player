// The dock's reason line (docs/design-system-table.md, Pauses and Always use): at one of the player's pauses, one quiet centred line above the armed line with the
// Pauses panel's mark drawn small (a lit pause, or the hollow ring once the pause is off), two muted words, and what a tap does in underlined bone. The whole
// line is one control, as wide as the dock's words: a tap turns this window's pause off or puts it back. No plate and no second line: it must not compete with the
// buttons under it. It is in the dock's pinned block, so it is measured with the buttons (table-dock.tsx).
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { PauseMark } from "../../../ui/pauses/marks.tsx";
import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { Text } from "../../../ui/text.tsx";
import { touchSlop, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import type { DockButton, DockReason } from "../table-choice.ts";
import { REASON_PT } from "./fit.ts";
import { useWords } from "../../../ui/words/index.ts";

const DOT = 14;

export function PauseReasonLine({ reason, onButton }: { reason: DockReason; onButton: (button: DockButton) => void }) {
  const t = useTableTokens();
  const w = useWords();
  const s = useUiScale();
  const ring = useFocusRing();
  const { button } = reason;
  const dot = { width: DOT * s, height: DOT * s, borderRadius: (DOT / 2) * s, alignItems: "center", justifyContent: "center" } as const;
  // The line is 32 pt tall; the slop makes the 44 pt target on a phone.
  const slop = touchSlop(s, REASON_PT * s);
  const off = button.action.kind === "pauseOff";
  return (
    <Pressable
      {...ring.props}
      testID={button.testID}
      accessibilityRole="button"
      accessibilityLabel={off ? w.a11yYourPause : w.a11yPauseOff}
      hitSlop={{ top: slop, bottom: slop }}
      onPress={() => onButton(button)}
      style={{ minHeight: REASON_PT * s, justifyContent: "center", borderRadius: CONTROL_RADIUS, ...ring.style }}
    >
      <View testID="pause-reason" className="flex-row items-center justify-center" style={{ gap: 6 * s }}>
        {reason.mark === "pause" ? (
          <View style={{ ...dot, backgroundColor: t.accent }}>
            <PauseMark color={t.onAccent} small />
          </View>
        ) : (
          <View accessible={false} style={{ ...dot, borderWidth: 1.5 * s, borderColor: t.muted }} />
        )}
        <Text testID="pause-reason-words" numberOfLines={1} className="text-label" style={{ color: t.muted, flexShrink: 1 }}>
          {reason.text}
        </Text>
        <Text numberOfLines={1} className="text-label" style={{ color: t.bone, textDecorationLine: "underline" }}>
          {button.label}
        </Text>
      </View>
    </Pressable>
  );
}
