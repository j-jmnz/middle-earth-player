// The pieces that say a thing is fan-made (docs/design-system.md, Fan-made content): the mark, the Source control and a publisher's panel. They use the existing chip, segmented control and
// tokens, and no colour of their own.
import { View } from "react-native";

import { Segmented } from "../../ui/choices/segmented";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { publisherName, SOURCES, type Source } from "../data/fan-made";
import { useWords } from "../../ui/words";
import { Chip } from "./chrome-marks";
import { BodyText } from "./chrome-text";
import { rowSurface } from "../../ui/surfaces";
import { useTableTokens } from "../../ui/use-table-tokens";

/** The Fan-made mark: an accent chip, with the word as its only signal (a card, a box, a deck row). */
export function FanMadeMark({ testID, onArt = false }: { testID?: string; onArt?: boolean }) {
  const w = useWords();
  return <Chip label={w.groupFanMade} tone="accent" testID={testID} onArt={onArt} />;
}

/** The Official / Fan-made control above a list (Scenarios, Campaigns, Collection). */
export function SourceControl({ value, onChange, testIDPrefix }: { value: Source; onChange: (next: Source) => void; testIDPrefix: string }) {
  const w = useWords();
  return <Segmented options={SOURCES} value={value} onChange={onChange} testIDPrefix={testIDPrefix} accessibilityLabel={w.sourceLabel} words={{ Official: w.groupOfficial, "Fan-made": w.groupFanMade }} />;
}

/** A publisher's panel on the Campaigns tab's Fan-made side: its name under the mark, and the one line that says it is not an official product. */
export function PublisherPanel({ publisher, testID }: { publisher: string; testID?: string }) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  return (
    <View testID={testID} accessible accessibilityLabel={w.publisherPanelLabel({ name: publisherName(publisher), mark: w.groupFanMade, line: w.notOfficialLine })} className="rounded-container" style={{ padding: 14 * s, gap: 6 * s, ...rowSurface(false, t) }}>
      <View className="flex-row items-center" style={{ gap: 8 * s }}>
        <FanMadeMark />
      </View>
      <Text className="font-display text-body text-bone">{publisherName(publisher)}</Text>
      <BodyText tone="muted">{w.notOfficialLine}</BodyText>
    </View>
  );
}
