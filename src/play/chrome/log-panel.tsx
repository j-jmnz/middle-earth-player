// The Log (docs/design-system-table.md, Reading panels): one round's engine steps and their causes, on paper, in the reading panels' frame. It opens on the round being
// played; the two buttons beside the round's name go to the rounds before it, back to the Setup (store/rounds.ts), and return. The lines are text only: they are how a
// player checks a number against its source.
import { useRef, type ComponentRef, type Ref } from "react";
import { ScrollView, View } from "react-native";

import { announce } from "../../ui/announce.ts";
import { GlassIconButton } from "../../ui/buttons.tsx";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { useWords, type Words } from "../../ui/words/index.ts";
import { closesCause, logLineSpeech, type LogLine } from "../store/log.ts";
import type { LogPage } from "../store/rounds.ts";
import { CLOSE_CLEAR, PanelClose } from "./reading-panels.tsx";
import { LineMark } from "./table-chrome.tsx";
import { usePanelFocus } from "./use-panel-focus.ts";

/** One line of the log on its paper: the move and, under it, its cause and the rule that closes it. A line whose cause is the next one's too leaves both to the last of them (`closes`); a screen reader hears the cause with each. */
function LogEntry({ line, closes, testID, ref }: { line: LogLine; closes: boolean; testID: string; ref?: Ref<ComponentRef<typeof View>> }) {
  const t = useTableTokens();
  return (
    <View ref={ref} testID={testID} accessible accessibilityLabel={logLineSpeech(line)} className={closes ? "border-b py-2" : "pt-2"} style={{ borderColor: t.inkLine }}>
      <View className="flex-row items-center gap-2">
        <LineMark mark={line.mark} />
        <Text className="shrink text-body text-ink">{line.text}</Text>
      </View>
      {line.cause && closes ? <Text className="mt-0.5 text-label text-inkMuted">{line.cause}</Text> : null}
    </View>
  );
}

/** The round a page of the Log holds, by name: "Setup", "Round 5" for the round being played and "Round 2 of 5" for one before it. */
function pageWords(round: number, current: number, w: Words): string {
  if (round === 0) return w.logSetup;
  return round === current ? w.pausesRound({ round }) : w.logRoundOf({ round, current });
}

// A chevron drawn as a view, like the panel's ✕.
function Chevron({ back, color }: { back: boolean; color: string }) {
  const s = useUiScale();
  const nudge = (back ? 2 : -2) * s;
  return <View style={{ width: 9 * s, height: 9 * s, borderLeftWidth: 1.75 * s, borderBottomWidth: 1.75 * s, borderColor: color, transform: [{ translateX: nudge }, { rotate: back ? "45deg" : "-135deg" }] }} />;
}

/** `current`: the round being played. `latest`: the page of that round opens scrolled to its newest lines (opened from the last move's line, the move the player tapped). An earlier round opens at its start. */
export function LogPanel({ page, current, lines, latest = false, onPage, onClose }: { page: LogPage; current: number; lines: readonly LogLine[]; latest?: boolean; onPage: (round: number) => void; onClose: () => void }) {
  const s = useUiScale();
  // The log reads oldest first; a screen reader's focus opens on the newest line (the round's name when there is none).
  const focus = usePanelFocus();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const toEnd = () => scroll.current?.scrollToEnd({ animated: false });
  const w = useWords();
  const { previous, next } = page;
  const turn = (round: number) => {
    onPage(round);
    announce(pageWords(round, current, w));
  };
  return (
    <View testID="log-sheet" collapsable={false} style={{ flexShrink: 1 }}>
      {/* As tall as the ✕ reaches down (its disc, at least 44 pt, starts 6 pt over the sheet's top: PanelClose), so the round's buttons stand clear below it at every scale. */}
      <View className="items-center" style={{ paddingHorizontal: CLOSE_CLEAR * s, minHeight: touch(s, CLOSE_CLEAR) - 6 * s }}>
        <Text accessibilityRole="header" className="font-display text-title text-ink">
          {w.tableLogTitle}
        </Text>
      </View>
      <PanelClose testID="log-close" onPress={onClose} />
      <View className="mt-2 flex-row items-center justify-between">
        <GlassIconButton paper testID="log-previous" label={w.logPrevious} disabled={previous == null} onPress={() => previous != null && turn(previous)} mark={(color) => <Chevron back color={color} />} />
        {/* Shrinks to one line: at a phone's largest text size a single word ("Vorbereitung") is wider than the room between the buttons. */}
        <Text ref={lines.length === 0 ? focus : undefined} testID="log-round" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit className="shrink text-center font-display text-heading text-ink">
          {pageWords(page.round, current, w)}
        </Text>
        <GlassIconButton paper testID="log-next" label={w.logNext} disabled={next == null} onPress={() => next != null && turn(next)} mark={(color) => <Chevron back={false} color={color} />} />
      </View>
      <ScrollView key={page.round} ref={scroll} onContentSizeChange={latest && page.round === current ? toEnd : undefined} className="mt-1" style={{ flexGrow: 0, flexShrink: 1 }}>
        {lines.length === 0 ? <Text className="text-center text-body text-inkMuted">{w.logEmpty}</Text> : null}
        {lines.map((line, index) => (
          <LogEntry key={line.key} ref={index === lines.length - 1 ? focus : undefined} testID={`log-line-${line.key}`} line={line} closes={closesCause(lines, index)} />
        ))}
      </ScrollView>
    </View>
  );
}
