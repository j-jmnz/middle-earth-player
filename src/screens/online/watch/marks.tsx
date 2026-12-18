// The spectators' marks in the table's top bar, beside the menu button (docs/design-system.md, Online play, Spectators): "Watching" for a spectator and the count of spectators for a seat. They are views over the table
// and take no tap: a tap goes to what lies under them. The bar leaves room for their width (`marksWidth`).
import { View } from "react-native";

import { CONTROL_RADIUS } from "../../../ui/radius";
import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { spectatorCount } from "./words";
import { useWords } from "../../../ui/words";

export function SpectatorMarks({ watching, spectators }: { watching: boolean; spectators: number }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const words = [...(watching ? [w.onWtWatchingMark] : []), ...(spectators > 0 ? [spectatorCount(spectators, w)] : [])];
  if (words.length === 0) return null;
  return (
    <View testID="online-watch-marks" pointerEvents="none" className="flex-row items-center" style={{ gap: 6 * s }}>
      {words.map((word, at) => (
        <Text key={word} testID={watching && at === 0 ? "online-watching-mark" : "online-spectators-mark"} numberOfLines={1} className="text-label" style={{ color: t.muted, backgroundColor: t.dusk, borderRadius: CONTROL_RADIUS, paddingHorizontal: 10 * s, paddingVertical: 4 * s }}>
          {word}
        </Text>
      ))}
    </View>
  );
}
