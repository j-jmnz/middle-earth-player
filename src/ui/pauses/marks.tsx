// The marks of the Pauses panel, its top-bar button and the dock's run to the next pause (docs/design-system-table.md, Pauses and Always use), drawn as views like the ✕ (buttons.tsx): no printed
// icon of the game fits, and a glyph depends on the font. A pause is two upright bars; a lock is a body under a shackle; a run is two arrowheads and a bar.
import { View } from "react-native";

import { useUiScale } from "../ui-scale.ts";

// A mark in the panel's legend is this much of its size on a step.
const SMALL = 0.55;

const HIDDEN = { accessible: false, importantForAccessibility: "no-hide-descendants" } as const;

/** Two upright bars: the table pauses here. */
export function PauseMark({ color, small }: { color: string; small?: boolean }) {
  const s = useUiScale() * (small ? SMALL : 1);
  const bar = { width: 3.5 * s, height: 12 * s, borderRadius: s, backgroundColor: color } as const;
  return (
    <View {...HIDDEN} style={{ flexDirection: "row", gap: 3 * s }}>
      <View style={bar} />
      <View style={bar} />
    </View>
  );
}

/** A closed lock: the table always asks here. */
export function LockMark({ color, small }: { color: string; small?: boolean }) {
  const s = useUiScale() * (small ? SMALL : 1);
  return (
    <View {...HIDDEN} style={{ alignItems: "center" }}>
      <View style={{ width: 8 * s, height: 6 * s, borderTopLeftRadius: 4 * s, borderTopRightRadius: 4 * s, borderWidth: 1.75 * s, borderBottomWidth: 0, borderColor: color }} />
      <View style={{ width: 12 * s, height: 8 * s, borderRadius: 2 * s, backgroundColor: color }} />
    </View>
  );
}

/** Two arrowheads and a bar: the table passes each window up to the next pause. */
export function SkipMark({ color }: { color: string }) {
  const s = useUiScale();
  const head = { width: 0, height: 0, borderTopWidth: 6 * s, borderBottomWidth: 6 * s, borderLeftWidth: 6 * s, borderTopColor: "transparent", borderBottomColor: "transparent", borderLeftColor: color } as const;
  return (
    <View {...HIDDEN} style={{ flexDirection: "row", alignItems: "center" }}>
      <View style={head} />
      <View style={head} />
      <View style={{ width: 2.5 * s, height: 12 * s, borderRadius: s, backgroundColor: color }} />
    </View>
  );
}
