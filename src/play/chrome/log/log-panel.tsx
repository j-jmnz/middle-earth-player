// The Log (docs/design-system-table.md, Reading panels): the whole game on paper, one round at a time, in the reading panels' frame. It opens on the round being played; the two buttons
// beside the round's name go to the rounds before and after it (store/rounds.ts), and the name opens the list of them all, which stands beside the lines where the panel is wide. The lines
// are how a player checks a number against its source, so an entry that sums some up opens them on a tap.
import { useRef, type ComponentRef, type Ref } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { announce } from "../../../ui/announce.ts";
import { GlassIconButton } from "../../../ui/buttons.tsx";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { LogFilter, LogSection, threatTrack } from "../../store/log-entries.ts";
import type { RoundFigures, Scoring } from "../../store/round-figures.ts";
import type { LogPage } from "../../store/rounds.ts";
import { CLOSE_CLEAR, PanelClose } from "../reading-panels.tsx";
import { usePanelFocus } from "../use-panel-focus.ts";
import { Chevron } from "./chevron.tsx";
import { LogFilters } from "./log-filters.tsx";
import { LogSections, ThreatList } from "./log-lines.tsx";
import { LogRounds, type RoundRow } from "./log-rounds.tsx";
import { LogSummary } from "./log-summary.tsx";
import { pageWords } from "./log-words.ts";

/** `threat`: the whole game's changes of threat while the Threat filter is on, else null, and `sections` the page's lines. `figures`: the page's, null for the Setup. */
export type LogView = { page: LogPage; current: number; sections: readonly LogSection[]; threat: ReturnType<typeof threatTrack> | null; figures: RoundFigures | null; rows: readonly RoundRow[]; best: ReturnType<Scoring["best"]>; ally: number | undefined };

const LIST_WIDTH = 270;

// The round's name between the two buttons. Where the list of rounds is not beside the lines it is the button that opens it.
function Title({ words, listed, onPress, ref }: { words: string; listed: boolean; onPress: (() => void) | null; ref?: Ref<ComponentRef<typeof View>> }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing(true);
  // Shrinks to one line: at a phone's largest text size a single word ("Vorbereitung") is wider than the room between the buttons.
  const name = <Text testID="log-round" accessibilityRole={onPress ? undefined : "header"} numberOfLines={1} adjustsFontSizeToFit className="shrink text-center font-display text-heading text-ink">{words}</Text>;
  if (!onPress) return <View ref={ref} className="shrink">{name}</View>;
  return (
    <Pressable {...ring.props} ref={ref} testID="log-list" accessibilityRole="button" accessibilityLabel={`${words}. ${w.logRounds}`} accessibilityState={{ expanded: listed }} aria-expanded={listed} onPress={onPress} style={{ flexShrink: 1 }}>
      <View className="flex-row items-center justify-center" style={{ minHeight: touch(s, 44), gap: 5 * s, borderRadius: 12 * s, ...ring.style }}>
        {name}
        <Chevron to={listed ? "up" : "down"} color={t.inkLabel} size={7} />
      </View>
    </Pressable>
  );
}

/**
 * `latest`: the round being played opens scrolled to its newest lines (opened from the last move's line, the move the player tapped). `wide`: the list of rounds stands beside the lines,
 * which run in two columns. `short`: a window with no height to spare, where the summary is one line and scrolls away with the filters.
 */
export function LogPanel({ view, filter, listed, latest, wide, short, onPage, onFilter, onList, onClose }: { view: LogView; filter: LogFilter; listed: boolean; latest: boolean; wide: boolean; short: boolean; onPage: (round: number) => void; onFilter: (filter: LogFilter) => void; onList: (open: boolean) => void; onClose: () => void }) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  // The log reads oldest first; a screen reader's focus opens on the newest line (the round's name when there is none).
  const focus = usePanelFocus();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const toEnd = () => scroll.current?.scrollToEnd({ animated: false });
  const { page, current, sections, threat, figures, rows, best, ally } = view;
  const { previous, next } = page;
  const turn = (round: number) => {
    onPage(round);
    announce(pageWords(round, current, w));
  };
  const list = listed && !wide;
  const words = list ? w.logRounds : threat ? w.logAllRounds : pageWords(page.round, current, w);
  const empty = sections.length === 0;
  const head = (
    <>
      {figures && !threat ? <LogSummary figures={figures} best={wide ? null : best} ally={ally} playing={page.round === current} layout={short ? "line" : wide ? "across" : "column"} /> : null}
      <LogFilters filter={filter} onPick={onFilter} />
    </>
  );
  // Combat and what follows it stand beside the phases before it, where there is room for two columns.
  const split = wide ? sections.findIndex((section) => section.phase === "Combat") : -1;
  const lines = (part: readonly LogSection[]) => <LogSections sections={part} setup={page.round === 0} spread={wide} last={part.at(-1) === sections.at(-1) ? focus : undefined} />;
  return (
    <View testID="log-sheet" collapsable={false} style={{ flexShrink: 1, flexDirection: "row", gap: 16 * s }}>
      {wide ? (
        <ScrollView style={{ width: LIST_WIDTH * s, flexGrow: 0, flexShrink: 0, borderRightWidth: 1, borderColor: withAlphaHex(t.inkLine, 0.4) }} contentContainerStyle={{ paddingRight: 12 * s }}>
          <LogRounds titled rows={rows} viewed={threat ? null : page.round} best={best} ally={ally} onPick={turn} />
        </ScrollView>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1, gap: 8 * s }}>
        {/* The row ends where the ✕ begins (PanelClose), and stands on its line. */}
        <View className="flex-row items-center justify-between" style={{ marginTop: -6 * s, paddingRight: (CLOSE_CLEAR + 4) * s, minHeight: touch(s, 44) }}>
          <GlassIconButton paper testID="log-previous" label={w.logPrevious} disabled={threat != null || previous == null} onPress={() => previous != null && turn(previous)} mark={(color) => <Chevron to="left" color={color} />} />
          <Title
            words={words}
            listed={listed}
            ref={empty && !threat ? focus : undefined}
            onPress={
              wide
                ? null
                : () => {
                    playSound("ui.select");
                    onList(!listed);
                  }
            }
          />
          <GlassIconButton paper testID="log-next" label={w.logNext} disabled={threat != null || next == null} onPress={() => next != null && turn(next)} mark={(color) => <Chevron to="right" color={color} />} />
        </View>
        {short || list ? null : head}
        <ScrollView key={list ? "rounds" : threat ? "threat" : `${page.round}-${filter}`} ref={scroll} onContentSizeChange={latest && !list && !threat && page.round === current ? toEnd : undefined} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 6 * s }}>
          {list ? (
            <LogRounds rows={rows} viewed={threat ? null : page.round} best={best} ally={ally} onPick={turn} />
          ) : (
            <>
              {short ? head : null}
              {threat ? <ThreatList rounds={threat} /> : null}
              {empty && !threat ? <Text className="py-3 text-center text-body text-inkMuted">{filter === "all" ? w.logEmpty : w.logNothing}</Text> : null}
              {threat ? null : split > 0 ? (
                <View className="flex-row items-start" style={{ gap: 28 * s }}>
                  <View className="flex-1">{lines(sections.slice(0, split))}</View>
                  <View className="flex-1">{lines(sections.slice(split))}</View>
                </View>
              ) : (
                <View>{lines(sections)}</View>
              )}
            </>
          )}
        </ScrollView>
      </View>
      <PanelClose testID="log-close" onPress={onClose} />
    </View>
  );
}
