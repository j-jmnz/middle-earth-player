// The columns of a History card beside a rail or sidebar (docs/design-system.md, History): the date, the scenario, the mode, the
// result and the score on one line, so a list of runs reads down as a table. A narrower card shrinks the scenario and the mode.
import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";

/** Each column's width in logical points. */
const WIDTHS = { date: 92, title: 300, mode: 180, result: 88, score: 80 };

export function Columns({ date, title, mode, result, score }: { date: string; title: ReactNode; mode: string; result: ReactNode; score: string }) {
  const s = useUiScale();
  return (
    <View className="flex-row items-center" style={{ columnGap: 12 * s }}>
      <Text className="text-label text-faint" style={{ width: WIDTHS.date * s }}>
        {date}
      </Text>
      <View className="flex-row flex-wrap items-center gap-2" style={{ width: WIDTHS.title * s, flexShrink: 1 }}>
        {title}
      </View>
      <Text className="text-label text-muted" style={{ width: WIDTHS.mode * s, flexShrink: 1 }}>
        {mode}
      </Text>
      <View className="flex-row" style={{ width: WIDTHS.result * s }}>
        {result}
      </View>
      <Text className="text-label text-bone" style={{ width: WIDTHS.score * s }}>
        {score}
      </Text>
    </View>
  );
}
