// The picture-in-picture icon beside the other player's dial in the top bar (docs/design-system-table.md, The other player's window): it opens and closes their window. Its target is 44 pt and
// covers the dial's label, so the dial under it keeps its own tap (the look at that player's whole table). Every seat's dial keeps the icon's room, so no dial moves when the player asked changes.
import { Pressable, View } from "react-native";
import { useStore } from "zustand";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { TOUCH_FLOOR, touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useSizeClass } from "../../../ui/use-size-class.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { OtherChoice } from "../../choice/other-choice.ts";
import type { TableStore } from "../../store/store.ts";
import { iconRoom } from "./icon-room.ts";
import { otherWindow, toggleOtherWindow } from "./window-store.ts";

/** The room after a seat's dial, with the icon in it on the other player's. Nothing at a table that has no other player (`other` null). `captioned`: the dial's label is under its ring, not beside it. */
export function WindowSlot({ store, other, seat, captioned }: { store: TableStore; other: OtherChoice | null; seat: number; captioned: boolean }) {
  const s = useUiScale();
  const { short } = useSizeClass();
  if (!other) return null;
  const room = iconRoom({ short, captioned, s });
  return <View style={{ width: room.width, height: touch(s, TOUCH_FLOOR) }}>{seat === other.seat ? <WindowIcon store={store} seat={seat} hot={other.hot.length > 0} size={room.icon} target={room.target} over={room.over} /> : null}</View>;
}

function WindowIcon({ store, seat, hot, size, target, over }: { store: TableStore; seat: number; hot: boolean; size: number; target: number; over: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing();
  const open = useStore(otherWindow, (state) => state.open);
  const plain = open ? t.accent : t.muted;
  const color = hot ? t.turn : plain;
  return (
    <Pressable
      {...ring.props}
      testID="other-window-icon"
      accessibilityRole="button"
      accessibilityLabel={w.opTitle({ player: seat + 1 })}
      accessibilityHint={hot ? w.opPickable : undefined}
      accessibilityState={{ expanded: open }}
      onPress={() => toggleOtherWindow(store)}
      style={{ position: "absolute", right: -over, top: 0, width: target, height: "100%" }}
    >
      {({ pressed }) => (
        // The icon stands at the end of the target, so the target covers the label before it.
        <View style={{ flex: 1, alignItems: "flex-end", justifyContent: "center", paddingRight: over, borderRadius: 999, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent", ...ring.style }}>
          <PipMark size={size} color={color} open={open} inside={t.night} />
          {/* The dot says it without the colour: a card of this player can be used in the open choice. */}
          {hot ? <View testID="other-window-dot" style={{ position: "absolute", right: over - 3 * s, top: "50%", marginTop: -size / 2 - 3 * s, width: 7 * s, height: 7 * s, borderRadius: 4 * s, backgroundColor: t.turn, borderWidth: 1, borderColor: t.night }} /> : null}
        </View>
      )}
    </Pressable>
  );
}

/** The picture-in-picture mark, drawn as views: a frame with a small window at its lower right. Open, the frame is filled and the small window is cut out of it. */
function PipMark({ size, color, open, inside }: { size: number; color: string; open: boolean; inside: string }) {
  const at = (sixteenths: number) => (sixteenths / 16) * size;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, justifyContent: "center" }}>
      <View style={{ width: size, height: at(13), borderRadius: at(3), borderWidth: at(1.7), borderColor: color, backgroundColor: open ? color : "transparent" }}>
        <View style={{ position: "absolute", right: at(1.5), bottom: at(1.2), width: at(5.4), height: at(4.2), borderRadius: at(0.9), backgroundColor: open ? inside : color }} />
      </View>
    </View>
  );
}
