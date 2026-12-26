// One row of the lists of keys and of gamepad buttons (shortcut-list.tsx, pad-list.tsx): the key's name in a capsule and what it does.
import { View } from "react-native";

import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";

export type KeyListSurface = "night" | "paper";

export function KeyRow({ keys, does, paper, dim = false, testID }: { keys: string; does: string; paper: boolean; dim?: boolean; testID: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  const word = paper ? "text-ink" : "text-bone";
  return (
    <View testID={testID} accessible accessibilityLabel={`${keys}: ${does}`} className="flex-row items-start" style={{ gap: 12 * s, opacity: dim ? 0.5 : 1 }}>
      <View style={{ width: 120 * s, alignItems: "flex-start" }}>
        <View style={{ borderRadius: CONTROL_RADIUS, borderWidth: 1 * s, borderColor: paper ? t.inkLabel : t.muted, paddingHorizontal: 8 * s, paddingVertical: 2 * s }}>
          <Text className={`text-label font-semibold ${word}`}>{keys}</Text>
        </View>
      </View>
      <Text className={`flex-1 text-label ${word}`}>{does}</Text>
    </View>
  );
}
