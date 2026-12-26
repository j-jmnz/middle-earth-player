// The gamepad's cursor on the table (docs/design-system-table.md, Gamepad): the focus ring around the card or pile it stands on (web/pad-table.ts). A layer over the canvas, as the Alt look is, so a move draws
// this one box and records no canvas scene. It takes no pointer and no focus, and shows only while the pad is the input in use. It is at its card at once, with no motion, as a focus ring is.
import { View, type ViewStyle } from "react-native";
import { useStore } from "zustand";

import { RING_OFFSET, RING_WIDTH } from "../../../ui/focus-ring-style.ts";
import { cardCorner } from "../../../ui/card-corner.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { usePadActive } from "../../../ui/web/gamepad/pad-store.ts";
import { padCursor } from "./pad-table.ts";

// The page's own position, as the Alt look's: the cursor is placed in client points.
const FIXED = "fixed" as string as ViewStyle["position"];
// One point more than a control's ring, on a card's picture and beside the glow; a dark line on each side parts it from both.
const WIDTH = RING_WIDTH + 1;

export function PadCursorLayer() {
  const active = usePadActive();
  const box = useStore(padCursor, (state) => state.box);
  const s = useUiScale();
  const t = useTableTokens();
  if (!active || box === null) return null;
  const out = (RING_OFFSET + WIDTH) * s;
  return (
    <View
      testID="pad-cursor"
      aria-hidden
      pointerEvents="none"
      style={{ position: FIXED, left: box.x - out, top: box.y - out, width: box.w + 2 * out, height: box.h + 2 * out, borderRadius: cardCorner(box.w, box.h) + out, borderWidth: WIDTH * s, borderColor: t.accentHigh, boxShadow: `0 0 0 ${s}px ${t.night}, inset 0 0 0 ${s}px ${t.night}` }}
    />
  );
}
