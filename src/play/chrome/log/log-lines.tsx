// The Log's lines on paper (docs/design-system-table.md, Reading panels): a round's entries under their phases, and the Threat filter's list of the whole game.
import { type ComponentRef, type Ref } from "react";
import { View } from "react-native";

import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import { entrySpeech, type LogEntry, type LogSection, type ThreatRow } from "../../store/log/log-entries.ts";
import { LineMark } from "../table-chrome.tsx";
import { phaseHeading, roundWords } from "./log-words.ts";

type ViewRef = Ref<ComponentRef<typeof View>>;

export function LogHeading({ title }: { title: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View className="flex-row items-center" style={{ gap: 10 * s, paddingTop: 10 * s }}>
      <Text accessibilityRole="header" className="font-display text-eyebrow uppercase text-inkLabel">
        {title}
      </Text>
      <View className="flex-1" style={{ height: 1, backgroundColor: withAlphaHex(t.inkLine, 0.4) }} />
    </View>
  );
}

// One entry, one element for a screen reader. The words stand clear of the mark, so every entry starts at one edge, with a mark or without.
function Entry({ entry, ref }: { entry: LogEntry; ref?: ViewRef }) {
  const s = useUiScale();
  return (
    <View ref={ref} testID={`log-line-${entry.key}`} accessible accessibilityLabel={entrySpeech(entry)} className="flex-row" style={{ gap: 8 * s, paddingVertical: 5 * s }}>
      <View style={{ paddingTop: 3 * s }}>
        <LineMark mark={entry.mark} />
      </View>
      <View className="flex-1">
        <Text className={`text-body ${entry.bad && !entry.sub ? "text-inkDanger" : "text-ink"}`}>{entry.text}</Text>
        {entry.sub ? <Text className={`text-label ${entry.bad ? "text-inkDanger" : "text-inkMuted"}`}>{entry.sub}</Text> : null}
        {entry.cause ? <Text className="text-label text-inkMuted">{entry.cause}</Text> : null}
      </View>
    </View>
  );
}

/** A round's sections. `last` is the newest line, which a screen reader's focus opens on. The Setup needs no heading: the round's name says it. */
export function LogSections({ sections, setup, last }: { sections: readonly LogSection[]; setup: boolean; last?: ViewRef }) {
  const w = useWords();
  return sections.map((section, at) => (
    <View key={`${section.phase ?? "none"}-${section.entries[0]?.key ?? at}`}>
      {section.phase && !setup ? <LogHeading title={phaseHeading(section.phase, w)} /> : null}
      {section.entries.map((entry, index) => (
        <Entry key={entry.key} entry={entry} ref={at === sections.length - 1 && index === section.entries.length - 1 ? last : undefined} />
      ))}
    </View>
  ));
}

// The Threat list's width where the panel has more: a total stays near its words.
const THREAT_WIDTH = 420;

/** Every change of threat of the game, the newest round first, with the total each left. */
export function ThreatList({ rounds }: { rounds: readonly { round: number; rows: readonly ThreatRow[] }[] }) {
  const s = useUiScale();
  const w = useWords();
  return [...rounds].reverse().map(({ round, rows }) => (
    <View key={round} style={{ maxWidth: THREAT_WIDTH * s }}>
      <LogHeading title={roundWords(round, w)} />
      {rows.map((row) => (
        <View key={row.key} testID={`log-threat-${row.key}`} accessible accessibilityLabel={[row.text, row.why, row.now].filter(Boolean).join(". ")} className="flex-row items-center justify-between" style={{ gap: 10 * s, paddingVertical: 4 * s }}>
          <View className="shrink">
            <Text className="text-body text-ink">{row.text}</Text>
            <Text className="text-label text-inkMuted">{row.why}</Text>
          </View>
          {row.now ? <Text className="font-semibold text-body text-ink">{row.now}</Text> : null}
        </View>
      ))}
    </View>
  ));
}
