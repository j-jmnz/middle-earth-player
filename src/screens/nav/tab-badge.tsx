// The count a tab carries (docs/design-system.md, Navigation): an `accent` disc 18 pt high with the number in `night`, ringed in `night`, at the icon's top right corner. The Scenarios tab holds the tables that wait for the player's decision.
// The tab's own label says the count to a screen reader (`tabBarAccessibilityLabel`), so the disc is hidden from it with the icon. Shared by the dock, the rail and the compact rail.
import { View } from "react-native";

import { badgeText } from "./tab-badge-text";
import { usePalette } from "../kit/palette-hook";
import { Text } from "../../ui/text";
import { textSize, useUiScale } from "../../ui/ui-scale";

export function TabBadge({ count }: { count: number }) {
  const palette = usePalette();
  const s = useUiScale();
  return (
    <View pointerEvents="none" testID="tab-badge" style={{ position: "absolute", top: -6 * s, right: -12 * s, minWidth: 18 * s, height: 18 * s, borderRadius: 9 * s, paddingHorizontal: 4 * s, alignItems: "center", justifyContent: "center", backgroundColor: palette.accent, borderWidth: 2 * s, borderColor: palette.night }}>
      <Text className="font-semibold" style={{ color: palette.night, fontSize: textSize(Math.min(s, 1.3), 11), lineHeight: 13 * Math.min(s, 1.3) }}>
        {badgeText(count)}
      </Text>
    </View>
  );
}
