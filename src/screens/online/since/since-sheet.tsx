// Since your last move (docs/design-system.md, Online play, Since your last move; docs/plans/online-ux.md, 6): a paper sheet over the table that lists what the other player did while the player was away, in the table's own
// words, oldest first, then one line that says what the table asks now. Show the table closes it. The sheet draws nothing the table does not say: the lines are the cue's wording and the ask is the dock's title.
import { View } from "react-native";

import { PrimaryButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { Sheet, useNight } from "../sheets";
import type { SinceView } from "./decide";
import { SINCE_SHOW, SINCE_SHOW_HINT, SINCE_TITLE, earlierMoves, sinceAsk, sinceLabel } from "./words";

export function SinceSheet({ since, ask, mine, onClose }: { since: SinceView | null; ask: string; mine: boolean; onClose: () => void }) {
  const night = useNight();
  const muted = night ? "text-muted" : "text-inkMuted";
  const ink = night ? "text-bone" : "text-ink";
  if (!since) return null;
  return (
    <Sheet
      visible
      onClose={onClose}
      closeLabel={SINCE_SHOW}
      testID="online-since"
      title={SINCE_TITLE}
      footer={
        <View className="mt-4">
          <PrimaryButton testID="online-since-show" label={SINCE_SHOW} surface={night ? "night" : "paper"} accessibilityHint={SINCE_SHOW_HINT} onPress={onClose} />
        </View>
      }
    >
      <View accessible accessibilityLabel={sinceLabel(since.lines.length + since.earlier)} testID="online-since-lines" className="gap-1">
        {since.kicker ? (
          <Text testID="online-since-kicker" className={`mb-1 text-label uppercase ${muted}`}>
            {since.kicker}
          </Text>
        ) : null}
        {since.earlier > 0 ? (
          <Text testID="online-since-earlier" className={`text-body ${muted}`}>
            {earlierMoves(since.earlier)}
          </Text>
        ) : null}
        {since.lines.map((line) => (
          <Text key={line.n} testID={`online-since-line-${line.n}`} className={`text-body ${ink}`}>
            <Text className={`font-display ${night ? "text-accent" : "text-ink"}`}>{since.other}</Text>
            {`: ${line.text}`}
          </Text>
        ))}
      </View>
      <Text testID="online-since-ask" className={`mt-3 font-display text-heading ${ink}`}>
        {sinceAsk(ask, mine)}
      </Text>
    </Sheet>
  );
}
