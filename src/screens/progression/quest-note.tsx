// The one muted line on the Scenarios tab's briefing of a quest a progression is at: this game does not count for it, with the way to its Release order (docs/design-system.md, Progression).
import { useFocusEffect, useRouter } from "expo-router";
import { View } from "react-native";

import { BodyText, TextButton } from "../kit/chrome";
import { useWords } from "../../ui/words";
import { useJourneys } from "./use-journeys";

export function QuestNote({ scenarioId }: { scenarioId: string }) {
  const w = useWords();
  const router = useRouter();
  const { journeys, read, hasProgression } = useJourneys();
  useFocusEffect(read);
  if (!hasProgression) return null;
  const journey = journeys.find((item) => item.standing?.scenarioId === scenarioId);
  if (!journey) return null;
  const { id, name } = journey.progression;
  return (
    <View testID="briefing-not-counted" className="mt-3">
      <BodyText tone="muted">{w.progNotCounted({ name })}</BodyText>
      <View className="-mx-3 flex-row">
        <TextButton testID="briefing-not-counted-release" label={w.progReleaseOrder} tone="accent" accessibilityLabel={w.progReleaseOrderLabel({ name })} onPress={() => router.push({ pathname: "/progression/[progressionId]", params: { progressionId: id } })} />
      </View>
    </View>
  );
}
