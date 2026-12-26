// A chevron drawn as a view, like the panel's ✕ (ui/buttons.tsx, CrossMark).
import { View } from "react-native";

import { useUiScale } from "../../../ui/ui-scale.ts";

const TURN = { left: "45deg", right: "-135deg", down: "-45deg", up: "135deg" } as const;
// The corner's point, moved so the mark looks centred.
const NUDGE = { left: [2, 0], right: [-2, 0], down: [0, -2], up: [0, 2] } as const;

export function Chevron({ to, color, size = 9, weight = 1.75 }: { to: keyof typeof TURN; color: string; size?: number; weight?: number }) {
  const s = useUiScale();
  const [x, y] = NUDGE[to];
  return <View style={{ width: size * s, height: size * s, borderLeftWidth: weight * s, borderBottomWidth: weight * s, borderColor: color, transform: [{ translateX: x * s }, { translateY: y * s }, { rotate: TURN[to] }] }} />;
}
