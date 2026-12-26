// The first player token (rr.first-player): a coin with a pennant, drawn from views so it is crisp at any size and needs no picture. It stands under the label of the seat that holds it (threat-dial.tsx) and beside the threat panel's words (reading-panels.tsx),
// which are what names it: the coin itself says nothing to a screen reader (docs/design-system-table.md, Top bar).
import { View } from "react-native";

/** `size` is the coin's diameter in screen points, `coin` its face and `mark` the pennant on it. */
export function FirstPlayerToken({ size, coin, mark, testID }: { size: number; coin: string; mark: string; testID?: string }) {
  const u = size / 16;
  return (
    <View testID={testID} pointerEvents="none" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: coin, overflow: "hidden" }}>
      <View style={{ position: "absolute", left: 5 * u, top: 3.25 * u, width: 1.5 * u, height: 9.75 * u, borderRadius: 0.75 * u, backgroundColor: mark }} />
      <View style={{ position: "absolute", left: 6 * u, top: 3.75 * u, width: 6 * u, height: 4.75 * u, backgroundColor: mark }} />
      {/* The pennant's swallowtail: a square of the coin's face, turned, over the flag's end. */}
      <View style={{ position: "absolute", left: 10.75 * u, top: 4.875 * u, width: 2.5 * u, height: 2.5 * u, backgroundColor: coin, transform: [{ rotate: "45deg" }] }} />
    </View>
  );
}
