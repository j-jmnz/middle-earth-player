// A fan-made scenario's line over its scene (docs/plans/fan-made-content.md, 4. Screens): the Fan-made mark, the publisher with its release's version and a link to the publisher's rules sheet.
import { Linking, View } from "react-native";

import { FAN_MADE_PUBLISHERS, isPublisherId } from "../../catalog/publishers";
import { Text } from "../../ui/text";
import { FanMadeMark, TextButton, useTitleShadow } from "../kit/chrome";
import { scenarioOf } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { releaseLine } from "../data/fan-made";
import { releaseOf } from "../data/fan-made-catalog";

const openRules = (url: string) => () => {
  Linking.openURL(url).catch(() => undefined);
};

/** Null for an official scenario. */
export function FanMadeNote({ scenarioId }: { scenarioId: string }) {
  const { catalog } = useDatabases();
  const titleShadow = useTitleShadow();
  const publisher = scenarioOf(scenarioId)?.origin?.publisher;
  if (publisher === undefined || !isPublisherId(publisher)) return null;
  const { rulesUrl, name } = FAN_MADE_PUBLISHERS[publisher];
  return (
    <View testID="briefing-fan-made" className="mt-3 flex-row flex-wrap items-center gap-x-2">
      <FanMadeMark onArt />
      <Text className="text-label text-bone" style={titleShadow}>
        {releaseLine(publisher, releaseOf(catalog, publisher))}
      </Text>
      <TextButton label="Rules sheet" tone="accent" small testID="briefing-rules-sheet" accessibilityLabel={`${name}: rules sheet, opens in the browser`} onPress={openRules(rulesUrl)} />
    </View>
  );
}
