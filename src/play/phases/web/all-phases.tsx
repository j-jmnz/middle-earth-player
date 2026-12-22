// The rail's seven names on the web and the desktop (phase-rail.canvaskit.tsx; docs/design-system-table.md, Wide window): the round's seven phases in one line, each over its own tick, the
// phase that runs in the headline's face and the others in the neighbors'. It draws only where the line fits the rail's slot in the top bar, which is measured; a short window (a phone on
// its side), Setup, the mulligan and the two steps outside the seven keep the rail as the phone draws it.
import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import Animated, { type AnimatedStyle } from "react-native-reanimated";

import { usePlainTitles } from "../../../ui/display-prefs.ts";
import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { measuredWidth } from "../../../ui/size-class.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { useSizeClass } from "../../../ui/use-size-class.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { groupWord, useWords } from "../../../ui/words/index.ts";
import { STOP_MARK, TICK, TICK_GAP } from "../../chrome/top-bar-layout.ts";
import { ROUND_PHASES, type Rail } from "../rail.ts";
import { allPhasesFit, longestAt, PHASE_GAP } from "./all-phases-fit.ts";

type Glow = AnimatedStyle<ViewStyle>;

// The line of seven. `current` is the column in the headline's face; the hidden line that is measured passes no `rail`, so it has no testID and no tick is lit.
function Line({ names, current, rail, stopAhead, glow }: { names: readonly string[]; current: number; rail: Rail | null; stopAhead: boolean; glow?: Glow }) {
  const t = useTableTokens();
  const { s } = useSizeClass();
  const plain = usePlainTitles();
  const w = useWords();
  return (
    <View testID={rail ? "rail-ticks" : undefined} style={{ flexDirection: "row", alignItems: "flex-start", gap: PHASE_GAP * s }}>
      {ROUND_PHASES.map((phase, index) => {
        const lit = index === current;
        const past = index < current;
        const skip = !lit && rail?.skipped?.includes(phase) === true;
        const twice = lit && rail?.additional === true;
        const side = !rail || lit ? null : phase === rail.previousPhase ? "previous" : phase === rail.nextPhase ? "next" : null;
        const name = names[index] ?? phase;
        return (
          <View key={phase} style={{ alignItems: "center" }}>
            {lit ? (
              <View style={{ paddingHorizontal: STOP_MARK * s }}>
                {glow ? <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: 2 * s, bottom: 2 * s, borderRadius: CONTROL_RADIUS, backgroundImage: `radial-gradient(50% 50% at 50% 50%, ${withAlphaHex(t.glow, 0.22)}, ${withAlphaHex(t.glow, 0)})` }, glow]} /> : null}
                <Text
                  testID={rail ? "rail-phase" : undefined}
                  numberOfLines={1}
                  className="font-display"
                  style={{ fontSize: 17 * s, lineHeight: 21 * s, letterSpacing: (plain ? 0.5 : 4) * s, color: t.bone, ...(t.depth === "light" ? {} : { textShadowColor: withAlphaHex(t.glow, 0.8), textShadowRadius: 10 * s, textShadowOffset: { width: 0, height: 0 } }) }}
                >
                  {name}
                </Text>
                {rail && stopAhead ? (
                  <Text testID="rail-stop-ahead" accessibilityLabel={w.a11yPauseAhead} className="font-display text-label text-accent" style={{ position: "absolute", right: 0, width: (STOP_MARK - 4) * s, lineHeight: 21 * s }}>
                    S
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text testID={side ? `rail-${side}` : undefined} numberOfLines={1} className={`text-label ${skip ? "text-faint" : "text-muted"}`} style={{ lineHeight: 21 * s }}>
                {name}
              </Text>
            )}
            <View testID={rail && twice ? "rail-additional" : undefined} style={{ flexDirection: "row", gap: TICK_GAP * s, marginTop: 3 * s }}>
              {(twice ? [0, 1] : [0]).map((copy) => (
                <View
                  key={copy}
                  style={{ width: TICK * s, height: 3 * s, borderRadius: 1.5 * s, backgroundColor: rail && lit ? t.accentHigh : skip ? withAlphaHex(t.bone, 0.04) : past ? t.accentLine : withAlphaHex(t.bone, 0.12), ...(rail && lit ? { boxShadow: `0 0 8px ${withAlphaHex(t.glow, 0.8)}` } : {}) }}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Whether the rail names all seven phases, the handler that hears the rail's width, and the hidden line that measures what the seven need. */
export function useAllPhases(rail: Rail): { shown: boolean; onRail: (event: LayoutChangeEvent) => void; measure: ReactNode } {
  const { s, short } = useSizeClass();
  const plain = usePlainTitles();
  const w = useWords();
  const names = ROUND_PHASES.map((phase) => groupWord(w.phaseName, phase));
  // What the line's width depends on: a new measure for each.
  const key = [s, plain, ...names].join("|");
  const [slot, setSlot] = useState(0);
  const [line, setLine] = useState({ key: "", width: 0 });
  const onRail = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setSlot((was) => measuredWidth(was, width));
  };
  const onLine = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) setLine({ key, width });
  };
  const measured = line.key === key;
  const shown = !short && ROUND_PHASES.includes(rail.phase) && measured && allPhasesFit(slot, line.width, s);
  // The line is measured with the longest name as the phase that runs, so the rail does not change its layout from one phase to the next. It stays mounted, hidden, so it is heard again
  // when the faces load and the names change width.
  const measure = short ? null : (
    <View aria-hidden pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 0, overflow: "hidden", opacity: 0 }}>
      <View style={{ width: 4000 }}>
        <View key={key} style={{ alignSelf: "flex-start" }} onLayout={onLine}>
          <Line names={names} current={longestAt(names)} rail={null} stopAhead={false} />
        </View>
      </View>
    </View>
  );
  return { shown, onRail, measure };
}

export function AllPhases({ rail, stopAhead, glow }: { rail: Rail; stopAhead: boolean; glow: Glow }) {
  const w = useWords();
  return <Line names={ROUND_PHASES.map((phase) => groupWord(w.phaseName, phase))} current={ROUND_PHASES.indexOf(rail.phase)} rail={rail} stopAhead={stopAhead} glow={glow} />;
}
