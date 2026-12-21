// The two marks of the view switch on a family's page (docs/design-system-feats.md, A family's page): a grid of four squares, drawn here, and the kit's list mark (`ListMark`), in the colour the segment gives.
// The game icons have no such pair, and a drawn mark costs no file. Hidden from a reader: the option's label names it.
import { View } from "react-native";

import { useUiScale } from "../../ui/ui-scale";

const SIZE = 14;
const GAP = 2;

/** Four squares in two lines. */
export function GridGlyph({ color }: { color: string }) {
  const s = useUiScale();
  const cell = (SIZE - GAP) / 2;
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: SIZE * s, height: SIZE * s, flexDirection: "row", flexWrap: "wrap", gap: GAP * s }}>
      {[0, 1, 2, 3].map((at) => (
        <View key={at} style={{ width: cell * s, height: cell * s, borderRadius: 1.5 * s, backgroundColor: color }} />
      ))}
    </View>
  );
}
