// The hero's words for a progression on the Campaigns hub (docs/design-system.md, Campaigns (campaign list)): the quest it is at, Resume, and Release order. The same shape as a campaign's next stop
// (src/screens/campaign/save-panels.tsx), with no Campaign log, since a progression writes none.
import { View } from "react-native";

import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { PrimaryPlate } from "../campaign/hub-parts";
import { PrimaryButton, TextButton } from "../kit/chrome";

export function ProgressionStop({ id, name, quest, kindNamed, onResume, onReleaseOrder }: { id: string; name: string; quest: string; kindNamed: boolean; onResume: () => void; onReleaseOrder: () => void }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <View testID={`progression-${id}`} style={{ gap: 14 * s }}>
      <View testID="continue-next" accessible accessibilityRole="header" accessibilityLabel={w.nextSummaryLine({ word: w.nextWordNext, name: quest })}>
        <Text className="font-display text-bone" style={{ fontSize: 24 * s, lineHeight: 28 * s }}>
          {quest}
        </Text>
      </View>
      <PrimaryPlate>
        <PrimaryButton label={w.actionResume} testID="continue" accessibilityLabel={w.progResumeLabel({ quest, name, kind: kindNamed })} onPress={onResume} />
      </PrimaryPlate>
      <View className="flex-row flex-wrap" style={{ gap: 8 * s }}>
        <TextButton label={w.progReleaseOrder} icon="oneRing" tone="accent" testID="continue-release-order" accessibilityLabel={w.progReleaseOrderLabel({ name })} onPress={onReleaseOrder} />
      </View>
    </View>
  );
}
