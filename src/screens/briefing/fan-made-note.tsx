// A fan-made scenario's line over its scene (docs/plans/fan-made-content.md, 4. Screens): the Fan-made mark, the publisher with its release's version and a link to the publisher's rules sheet.
import { View } from "react-native";

import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../catalog/publishers";
import { Text } from "../../ui/text";
import { FanMadeMark, TextButton, useTitleShadow } from "../kit/chrome";
import { scenarioOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { releaseLine } from "../data/fan-made";
import { releaseOf } from "../data/fan-made-catalog";
import { open } from "../settings/links";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";

/** Null for an official scenario. */
export function FanMadeNote({ scenarioId }: { scenarioId: string }) {
  const { catalog } = useDatabases();
  const titleShadow = useTitleShadow();
  const w = useWords();
  const { small } = useSizeClass();
  const publisher = scenarioOf(scenarioId)?.origin?.publisher;
  if (publisher === undefined || !isPublisherId(publisher)) return null;
  const { rulesUrl, name } = FAN_MADE_PUBLISHERS[publisher];
  return (
    <View testID="briefing-fan-made" className="mt-3 flex-row flex-wrap items-center gap-x-2">
      <FanMadeMark onArt />
      <Text className="text-label text-bone" style={titleShadow}>
        {releaseLine(publisher, releaseOf(catalog, publisher))}
      </Text>
      {/* On a small phone the link takes a line of its own, where its word starts level with the line above. */}
      <View className={small ? "-ml-3" : ""}>
        <TextButton label={w.briefRulesSheet} tone="accent" small testID="briefing-rules-sheet" accessibilityLabel={w.a11yRulesSheet({ name })} onPress={open(rulesUrl)} />
      </View>
    </View>
  );
}
