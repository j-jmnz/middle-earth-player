// The Log (docs/design-system-table.md, Reading panels): the whole game on paper, one round at a time, in the reading panels' frame. It opens on the round being played; the two buttons
// beside the round's name go to the rounds before and after it (store/log/rounds.ts), and the name opens the list of them all, which stands beside the lines where the panel is wide.
import { useRef, type ComponentRef, type Ref } from "react";
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";

import { announce } from "../../../ui/announce.ts";
import { GlassIconButton } from "../../../ui/buttons.tsx";
import { ringRoom, ringScroll } from "../../../ui/focus-ring-style.ts";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { shrinkFloor, textSize, touch, useUiScale } from "../../../ui/ui-scale.ts";
import { focusNode } from "../../../ui/use-reader-focus.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { LogFilter, LogSection, threatTrack } from "../../store/log/log-entries.ts";
import type { LogPage } from "../../store/log/rounds.ts";
import { CLOSE_CLEAR, PanelClose } from "../reading-panels.tsx";
import { usePanelFocus } from "../use-panel-focus.ts";
import { Chevron } from "./chevron.tsx";
import { LogFilters } from "./log-filters.tsx";
import { LogSections, ThreatList } from "./log-lines.tsx";
import { LogRounds, type RoundRow } from "./log-rounds.tsx";
import { roundWords } from "./log-words.ts";

/** `threat`: the whole game's changes of threat while the Threat filter is on, else null, and `sections` the page's lines. `best`: the score of the player's best win. */
export type LogView = { page: LogPage; current: number; sections: readonly LogSection[]; threat: ReturnType<typeof threatTrack> | null; rows: readonly RoundRow[]; best: number | null; ally: number | undefined };

const LIST_WIDTH = 270;

// The round's name between the two buttons: the button that opens the list of rounds.
function Title({ words, listed, onPress, ref }: { words: string; listed: boolean; onPress: () => void; ref?: Ref<ComponentRef<typeof View>> }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const { fontScale } = useWindowDimensions();
  const ring = useFocusRing(true);
  // Shrinks to one line: at a phone's largest text size a single word ("Vorbereitung") is wider than the room between the buttons.
  const name = <Text testID="log-round" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={shrinkFloor(textSize(s, 17), fontScale, 0.6)} className="shrink text-center font-display text-heading text-ink">{words}</Text>;
  return (
    <Pressable {...ring.props} ref={ref} testID="log-list" accessibilityRole="button" accessibilityLabel={`${w.menuLog}. ${words}`} accessibilityHint={listed ? undefined : w.logRounds} accessibilityState={{ expanded: listed }} aria-expanded={listed} onPress={onPress} style={{ flexShrink: 1 }}>
      <View className="flex-row items-center justify-center" style={{ minHeight: touch(s, 44), gap: 5 * s, borderRadius: 12 * s, ...ring.style }}>
        {name}
        <Chevron to={listed ? "up" : "down"} color={t.inkLabel} size={7} />
      </View>
    </Pressable>
  );
}

/**
 * `latest`: the round being played opens scrolled to its newest lines (opened from the last move's line, the move the player tapped). `wide`: the list of rounds stands beside the lines,
 * which run in two columns. `short`: a window with no height to spare, where the filters scroll away with the lines.
 */
export function LogPanel({ view, filter, listed, latest, wide, short, onPage, onFilter, onList, onClose }: { view: LogView; filter: LogFilter; listed: boolean; latest: boolean; wide: boolean; short: boolean; onPage: (round: number) => void; onFilter: (filter: LogFilter) => void; onList: (open: boolean) => void; onClose: () => void }) {
  const s = useUiScale();
  const t = useTableTokens();
  const w = useWords();
  // The log reads oldest first; a screen reader's focus opens on the newest line.
  const focus = usePanelFocus();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { page, current, sections, threat, rows, best, ally } = view;
  const { previous, next } = page;
  const turn = (round: number) => {
    onPage(round);
    announce(roundWords(round, w));
  };
  const list = listed && !wide;
  const empty = sections.length === 0 && !threat;
  // The newest lines come into view when the panel opens on them and when one is added.
  const shownAt = useRef(-1);
  const lineCount = page.steps.length + (page.notes?.moves.length ?? 0);
  const follow = () => {
    if (!latest || list || threat || page.round !== current || shownAt.current === lineCount) return;
    shownAt.current = lineCount;
    scroll.current?.scrollToEnd({ animated: false });
  };
  // A round picked from the list takes the list away, so focus goes to the round's name.
  const name = useRef<ComponentRef<typeof View>>(null);
  const picked = (round: number) => {
    turn(round);
    const title = name.current;
    if (Platform.OS === "web") title?.focus();
    else focusNode(title);
  };
  const rings = ringScroll(s);
  const filters = (
    <LogFilters
      filter={filter}
      wide={wide}
      onPick={(one) => {
        onFilter(one);
        scroll.current?.scrollTo({ y: 0, animated: false });
      }}
    />
  );
  // Combat and what follows it stand beside the phases before it, where there is room for two columns.
  const split = wide ? sections.findIndex((section) => section.phase === "Combat") : -1;
  const lines = (part: readonly LogSection[]) => <LogSections sections={part} setup={page.round === 0} last={part.at(-1) === sections.at(-1) ? focus : undefined} />;
  return (
    <View testID="log-sheet" collapsable={false} style={{ flexGrow: 1, flexShrink: 1, flexDirection: "row", gap: 16 * s }}>
      {wide ? (
        <ScrollView style={{ width: LIST_WIDTH * s, flexGrow: 0, flexShrink: 0, borderRightWidth: 1, borderColor: withAlphaHex(t.inkLine, 0.4) }} contentContainerStyle={{ paddingLeft: ringRoom(s), paddingRight: 12 * s }}>
          <LogRounds titled rows={rows} viewed={threat ? null : page.round} best={best} ally={ally} onPick={turn} />
        </ScrollView>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1, gap: 8 * s }}>
        {/* The row ends where the ✕ begins (PanelClose), and stands on its line. The list beside the lines names the round, so a wide panel has the filters here. */}
        {wide ? (
          <View style={{ marginTop: -6 * s, paddingRight: (CLOSE_CLEAR + 10) * s }}>{filters}</View>
        ) : (
          <View className="flex-row items-center justify-between" style={{ marginTop: -6 * s, gap: 2 * s, paddingRight: (CLOSE_CLEAR + 10) * s, minHeight: touch(s, 44) }}>
            <GlassIconButton paper testID="log-previous" label={w.logPrevious} disabled={list || threat != null || previous == null} onPress={() => previous != null && turn(previous)} mark={(color) => <Chevron to="left" color={color} />} />
            <Title
              words={list || threat ? w.logRounds : roundWords(page.round, w)}
              listed={listed}
              ref={name}
              onPress={() => {
                playSound("ui.select");
                onList(!listed);
              }}
            />
            <GlassIconButton paper testID="log-next" label={w.logNext} disabled={list || threat != null || next == null} onPress={() => next != null && turn(next)} mark={(color) => <Chevron to="right" color={color} />} />
          </View>
        )}
        {wide || short || list ? null : filters}
        <ScrollView key={list ? "rounds" : page.round} ref={scroll} onContentSizeChange={follow} style={{ flexGrow: 0, flexShrink: 1, ...rings.style }} contentContainerStyle={{ gap: 6 * s, ...rings.content }}>
          {list ? (
            <LogRounds rows={rows} viewed={threat ? null : page.round} best={best} ally={ally} onPick={picked} />
          ) : (
            <>
              {short && !wide ? filters : null}
              {threat ? <ThreatList rounds={threat} /> : null}
              {empty ? (
                <View ref={focus} accessible>
                  <Text className="py-3 text-center text-body text-inkMuted">{filter === "all" ? w.logEmpty : w.logNothing}</Text>
                </View>
              ) : null}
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
