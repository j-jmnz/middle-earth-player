// The dock's reason line (docs/design-system-table.md, Pauses and Always use): why the table asks at this window while Pauses are on, with the Pauses panel's
// mark (a lit pause, or the hollow ring of a step the table passes), a few words, and at most one control, which turns this window's pause off or puts it back
// on one tap. It stands above the armed line, in the dock's pinned block, so it is measured with the buttons (table-dock.tsx).
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { PauseMark } from "../../../ui/pauses/marks.tsx";
import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { Text } from "../../../ui/text.tsx";
import { touchSlop, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import type { DockButton, DockReason } from "../table-choice.ts";
import { REASON_PT } from "./fit.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";

const DOT = 16;

export function PauseReasonLine({ reason, onButton }: { reason: DockReason; onButton: (button: DockButton) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const { button } = reason;
  const dot = { width: DOT * s, height: DOT * s, borderRadius: (DOT / 2) * s, alignItems: "center", justifyContent: "center" } as const;
  const slop = touchSlop(s, REASON_PT * s);
  return (
    <View testID="pause-reason" className="flex-row items-center" style={{ minHeight: REASON_PT * s, gap: 6 * s, paddingHorizontal: 8 * s, paddingVertical: 4 * s, borderRadius: 8 * s, backgroundColor: withAlphaHex(t.bone, 0.08) }}>
      {reason.mark === "pause" ? (
        <View style={{ ...dot, backgroundColor: t.accent }}>
          <PauseMark color={t.onAccent} small />
        </View>
      ) : (
        <View accessible={false} style={{ ...dot, borderWidth: 1.5 * s, borderColor: t.muted }} />
      )}
      <Text testID="pause-reason-words" className="flex-1 text-label" style={{ color: t.bone }}>
        {reason.text}
      </Text>
      {button ? (
        <Pressable {...ring.props} testID={button.testID} accessibilityRole="button" accessibilityLabel={button.testID === "pause-off" ? "Turn this pause off" : "Put this pause back"} hitSlop={{ top: slop, bottom: slop, left: 8 * s, right: 8 * s }} onPress={() => onButton(button)} style={{ borderRadius: CONTROL_RADIUS, ...ring.style }}>
          <Text className="text-label" style={{ color: t.muted, textDecorationLine: "underline" }}>
            {button.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
