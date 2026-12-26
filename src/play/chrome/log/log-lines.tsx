// The Log's lines on paper (docs/design-system-table.md, Reading panels): a round's entries under their phases, and the Threat filter's list of the whole game.
import { useState, type ComponentRef, type Ref } from "react";
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { Text } from "../../../ui/text.tsx";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import { entrySpeech, type LogEntry, type LogSection, type ThreatRow } from "../../store/log-entries.ts";
import { LineMark } from "../table-chrome.tsx";
import { Chevron } from "./chevron.tsx";
import { phaseHeading } from "./log-words.ts";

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

// The words stand clear of the mark, so every entry starts at one edge, with a mark or without.
function Lines({ entry, open }: { entry: LogEntry; open: boolean }) {
  const s = useUiScale();
  return (
    <View className="flex-1 flex-row" style={{ gap: 8 * s }}>
      <View style={{ paddingTop: 3 * s }}>
        <LineMark mark={entry.mark} />
      </View>
      <View className="flex-1" style={{ gap: 2 * s }}>
        <Text className={`text-body ${entry.bad && !entry.sub ? "text-inkDanger" : "text-ink"}`}>{entry.text}</Text>
        {entry.sub ? <Text className={`text-label ${entry.bad ? "text-inkDanger" : "text-ink"}`}>{entry.sub}</Text> : null}
        {entry.cause ? <Text className="text-label text-inkMuted">{entry.cause}</Text> : null}
        {open
          ? entry.details.map((detail, at) => (
              <Text key={at} className="text-label text-inkMuted">
                {detail.cause ? `${detail.text}. ${detail.cause}` : detail.text}
              </Text>
            ))
          : null}
      </View>
    </View>
  );
}

/** One entry. One that sums lines up opens them on a tap (a chevron says so); `spread` starts with a list of names open, where the panel has the room. */
function Entry({ entry, spread, ref }: { entry: LogEntry; spread: boolean; ref?: ViewRef }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing(true);
  const [open, setOpen] = useState(spread && entry.details.length === 1);
  const said = [entrySpeech(entry), ...(open ? entry.details.map((detail) => entrySpeech({ ...detail, sub: null })) : [])].join(". ");
  if (entry.details.length === 0) {
    return (
      <View ref={ref} testID={`log-line-${entry.key}`} accessible accessibilityLabel={said} className="flex-row" style={{ paddingVertical: 6 * s }}>
        <Lines entry={entry} open={false} />
      </View>
    );
  }
  return (
    <Pressable {...ring.props} ref={ref} testID={`log-line-${entry.key}`} accessibilityRole="button" accessibilityLabel={said} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setOpen(!open)}>
      {({ pressed }) => (
        <View className="flex-row" style={{ minHeight: touch(s, 44), paddingVertical: 6 * s, gap: 8 * s, borderRadius: 8 * s, ...(pressed ? { backgroundColor: withAlphaHex(t.ink, 0.06) } : {}), ...ring.style }}>
          <Lines entry={entry} open={open} />
          {/* On the first line, so it stays under the finger while the entry opens. */}
          <View style={{ width: 16 * s, height: 22 * s, alignItems: "center", justifyContent: "center" }}>
            <Chevron to={open ? "up" : "down"} color={t.inkLabel} size={7} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A round's sections. `last` is the newest line, which a screen reader's focus opens on. The Setup needs no heading: the round's name says it. */
export function LogSections({ sections, setup, spread, last }: { sections: readonly LogSection[]; setup: boolean; spread: boolean; last?: ViewRef }) {
  const w = useWords();
  return sections.map((section, at) => (
    <View key={`${section.phase ?? "none"}-${section.entries[0]?.key ?? at}`}>
      {section.phase && !setup ? <LogHeading title={phaseHeading(section.phase, w)} /> : null}
      {section.entries.map((entry, index) => (
        <Entry key={entry.key} entry={entry} spread={spread} ref={at === sections.length - 1 && index === section.entries.length - 1 ? last : undefined} />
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
      <LogHeading title={round === 0 ? w.logSetup : w.pausesRound({ round })} />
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
