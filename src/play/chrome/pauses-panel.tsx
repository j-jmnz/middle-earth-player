// The Pauses panel, on every platform (docs/design-system-table.md, Pauses and Always use): the one place the player sets where the table pauses. It opens in the reading
// panels' frame, as the table settings do (table-layers.tsx), from a tap on the top bar's phase rail, the table menu's Pauses row, and on the web S and the Pauses button;
// `stopsPanel` (src/ui/pauses/panel-store.ts) says it is open. It is drawn as the settings are: a title, a Segmented of the four presets (play/phases/stop-presets.ts), a
// section heading that names the round (not on a short screen), and a row for each phase with its name in a row title's type and its steps in order (play/phases/pause-rows.ts). A step is a round
// mark with a one-word label: lit silver with two bars where the table pauses (the settings' own highlight, a switch that is on), a hollow ring where it passes, a dim silver with a lock where it always asks (planning and the quest
// commit). A tap on a step turns its pause on or off and writes the `stops` setting. The row of the phase the game is in is washed, and the step it is at wears a ring.
// A tap on a phase's name shows that phase's steps in words under it, from the turn reference (play/phases/carousel.ts): the round's reference, read one phase at a time.
// Where the frame is too short for the rows one under the other (a phone, which plays in landscape, or a low window) the frame is wide and the phases flow in lines, so the
// round shows without scrolling, and an opened phase stands alone with its words.
// Under the phases, above the legend (at its right where the phases flow), one row turns Hold each card on or off (reveal-wait-row.tsx).
// It reads the game only while open: the round, the phase, the step the game is at, and an opened phase's steps.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStore } from "zustand";

import { useFocusRing } from "../../ui/focus-ring.ts";
import { LockMark, PauseMark } from "../../ui/pauses/marks.tsx";
import { SectionHeading } from "../../ui/section-heading.tsx";
import { Segmented } from "../../ui/choices/segmented.tsx";
import { playSound } from "../../ui/sound/sound.ts";
import { rowSurface, selectedWash } from "../../ui/surfaces.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { ruleTitle } from "../cards/ledger.ts";
import { phaseWords } from "../phases/carousel.ts";
import { PAUSE_ROWS, stepNow, stepSaid, type PauseRow, type PauseStep } from "../phases/pause-rows.ts";
import { pausesAt, presetChange, presetNotes, presetOf, presetWords, stepChange, STOP_PRESETS, type PresetChoice } from "../phases/stop-presets.ts";
import type { TableStore } from "../store/store.ts";
import { onFill, RoundMark, spaceTaps } from "./pause-mark.tsx";
import { CLOSE_CLEAR, PanelClose } from "./reading-panels.tsx";
import { RevealWaitRow } from "./reveal-wait-row.tsx";
import { usePanelFocus } from "./use-panel-focus.ts";
import { groupWord, useWords, type Words } from "../../ui/words/index.ts";

// Where the frame is short the panel is this wide at most (table-layers.tsx), so the phases flow three lines deep.
export const PAUSES_FLOW_MAX = 800;
// The frame height the seven rows need one under the other, with the title, the presets, the heading and the legend; under it the phases flow.
export const PAUSES_COLUMN_MIN = 740;
// The least width of the rows' layout: the phase's name and Combat's six steps on one line.
export const PAUSES_COLUMN_WIDTH = 410;
// The column of the phases' names.
const NAME = 92;

const choose = (preset: PresetChoice) => {
  if (preset !== "custom") tableSettings.getState().update(presetChange(preset));
};
const tapStep = (id: string) => {
  playSound("ui.select");
  const { settings, update } = tableSettings.getState();
  update(stepChange(settings, id));
};

// What a screen reader hears for each preset: its word, then its one-line result.
const presetSaid = (w: Words) => Object.fromEntries(STOP_PRESETS.map((preset) => [preset, `${presetWords(w)[preset]}. ${presetNotes(w)[preset]}`])) as Record<(typeof STOP_PRESETS)[number], string>;

// One step: its round mark in a 44 pt target and its one-word label. A locked step is not a control.
function Step({ row, step, pauses, now }: { row: PauseRow; step: PauseStep; pauses: boolean; now: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const w = useWords();
  const on = step.locked || pauses;
  const mark = <RoundMark lit={pauses} locked={step.locked} now={now} focus={ring.style} />;
  const box = { width: touch(s, 44), height: touch(s, 44), alignItems: "center", justifyContent: "center" } as const;
  const said = `${stepSaid(row, step, w)}${now ? `. ${w.a11yNowMark}` : ""}`;
  return (
    <View testID={`stops-step-${step.id}`} className="items-center" style={{ width: touch(s, 44) }}>
      {step.locked ? (
        <View accessible accessibilityRole="text" accessibilityLabel={said} style={box}>
          {mark}
        </View>
      ) : (
        <Pressable {...ring.props} testID={`stops-switch-${step.id}`} collapsable={false} accessibilityRole="switch" accessibilityLabel={said} accessibilityState={{ checked: pauses }} aria-checked={pauses} onPress={() => tapStep(step.id)} onKeyDown={(event) => spaceTaps(event, () => tapStep(step.id))} style={box}>
          {mark}
        </Pressable>
      )}
      <Text importantForAccessibility="no" aria-hidden className={now ? "text-label font-semibold underline" : "text-label"} numberOfLines={1} style={{ color: on || now ? t.bone : t.muted }}>
        {groupWord(w.pauseShort, step.id)}
      </Text>
    </View>
  );
}

// What the three marks mean, in one line at the panel's foot: each mark as a step draws it, small.
function Legend() {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const legend = [w.pausesLegendPauses, w.pausesLegendPasses, w.pausesLegendAsks];
  const dot = { width: 18 * s, height: 18 * s, borderRadius: 9 * s, alignItems: "center", justifyContent: "center" } as const;
  const marks = [
    <View key="pauses" style={{ ...dot, ...onFill(t) }}>
      <PauseMark color={t.onAccent} small />
    </View>,
    <View key="passes" style={{ ...dot, borderWidth: 2 * s, borderColor: t.muted }} />,
    <View key="asks" style={{ ...dot, backgroundColor: t.accentLine }}>
      <LockMark color={t.bone} small />
    </View>,
  ];
  return (
    <View testID="stops-legend" className="flex-row flex-wrap" style={{ gap: 16 * s, marginTop: 8 * s, paddingLeft: 4 * s }}>
      {legend.map((word, at) => (
        <View key={word} className="flex-row items-center" style={{ gap: 6 * s }}>
          {marks[at]}
          <Text className="text-label" style={{ color: t.muted }}>
            {word}
          </Text>
        </View>
      ))}
    </View>
  );
}

// The steps of one phase in words, as the turn reference has them: each step's rule titles, then what the player decides there. The step the game is in is bone.
function PhaseSteps({ store, ctx, phase }: { store: TableStore; ctx: ReduceContext; phase: string }) {
  const s = useUiScale();
  const w = useWords();
  // The same list for the same game (phaseWords keeps it), so a change elsewhere in the store draws nothing here.
  const steps = useStore(store, (state) => phaseWords(state.game, ctx, phase, ruleTitle));
  const marks = (PAUSE_ROWS.find((row) => row.phase === phase)?.steps ?? []).map((step) => `${groupWord(w.pauseShort, step.id)}: ${step.title.charAt(0).toLowerCase()}${step.title.slice(1)}`).join(" \u00B7 ");
  return (
    <View testID={`stops-steps-${phase.toLowerCase()}`} style={{ paddingHorizontal: 10 * s, paddingBottom: 8 * s, gap: 6 * s }}>
      {steps.map((step) => (
        <View key={step.id}>
          <Text className={step.current ? "text-label font-semibold text-bone" : "text-label text-bone"}>{step.words}</Text>
          {step.decision ? <Text className="text-label text-muted">{step.decision}</Text> : null}
        </View>
      ))}
      {/* What each mark of the row stands for: its label, then the window's title. */}
      <Text className="text-label text-muted">{marks}</Text>
    </View>
  );
}

// A small chevron, drawn as a view like the ✕: right while the phase is closed, down while its steps show.
function Chevron({ open, color }: { open: boolean; color: string }) {
  const s = useUiScale();
  return <View accessible={false} importantForAccessibility="no" style={{ width: 7 * s, height: 7 * s, borderRightWidth: 1.75 * s, borderBottomWidth: 1.75 * s, borderColor: color, transform: [{ rotate: open ? "45deg" : "-45deg" }] }} />;
}

// One phase: its name, which opens its steps in words, and its steps as marks. `flow`: the phase is as wide as its steps need, so several stand in a line.
function Phase({ row, now, here, open, flow, onOpen, children }: { row: PauseRow; now: string | null; here: boolean; open: boolean; flow: boolean; onOpen: () => void; children?: ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const w = useWords();
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  return (
    <View testID={here ? "stops-now" : undefined} className="rounded-item" style={{ ...(flow ? {} : { width: "100%" }), ...(here ? selectedWash(t) : rowSurface(false, t)) }}>
      <View className="flex-row items-center" style={{ paddingVertical: 4 * s, paddingLeft: 10 * s, paddingRight: 4 * s }}>
        <Pressable
          {...ring.props}
          testID={`stops-phase-${row.phase.toLowerCase()}`}
          accessibilityRole="button"
          accessibilityLabel={groupWord(w.phaseName, row.phase)}
          accessibilityHint={w.a11yShowsPhase}
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={onOpen}
          className="flex-row items-center"
          style={{ width: (NAME + Number(w.pausesNameExtra)) * s, minHeight: touch(s, 44), gap: 6 * s, ...ring.style }}
        >
          <Text className="text-body font-semibold" numberOfLines={1} style={{ color: here || open ? t.bone : t.muted }}>
            {groupWord(w.phaseName, row.phase)}
          </Text>
          <Chevron open={open} color={t.muted} />
        </Pressable>
        <View className={flow ? "flex-row" : "flex-1 flex-row flex-wrap"}>
          {row.steps.map((step) => (
            <Step key={step.id} row={row} step={step} pauses={!step.locked && pausesAt({ stopsOn, stops }, step.id)} now={step.id === now} />
          ))}
        </View>
      </View>
      {children}
    </View>
  );
}

/**
 * The panel's content, in the reading frame. `flow`: the frame is wide and short (a phone), so the phases flow in lines and an opened phase stands alone. `height`: the
 * panel's height where the rows stand one under the other (the frame's room, as the table settings fill it), so opening a phase moves no row; null where they flow.
 */
export function PausesPanel({ store, ctx, flow, height, onClose }: { store: TableStore; ctx: ReduceContext; flow: boolean; height: number | null; onClose: () => void }) {
  const s = useUiScale();
  const focus = usePanelFocus();
  const w = useWords();
  const choice = useStore(tableSettings, (state) => presetOf(state.settings));
  // Read here so only an open panel looks at the game.
  const now = useStore(store, (state) => stepNow(state.game));
  const phase = useStore(store, (state) => state.game.phase);
  const round = useStore(store, (state) => state.game.round);
  const [opened, setOpened] = useState<string | null>(null);
  const steps = opened ? <PhaseSteps store={store} ctx={ctx} phase={opened} /> : null;
  // On the web the keyboard's focus goes to the title when the panel opens, so Tab moves through the panel next. usePanelFocus is the screen reader's focus, on the
  // phone only; a phone with no reader has no focus to move, and the call does nothing there.
  const head = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    head.current?.focus();
  }, []);
  const presets = (
    <View testID="stops-presets" style={flow ? { flex: 1 } : { paddingTop: 6 * s }}>
      <Segmented options={STOP_PRESETS} value={choice} onChange={choose} testIDPrefix="stops-preset" accessibilityLabel={w.a11yHowOften} stretch words={presetWords(w)} labels={presetSaid(w)} />
    </View>
  );
  return (
    <View testID="stops-panel" collapsable={false} style={{ flexShrink: 1, ...(height != null ? { height } : {}) }}>
      {/* On a short screen the presets share the title's line and the round is not named, so the phases keep the height. */}
      <View className="flex-row items-center" style={{ paddingRight: (CLOSE_CLEAR + (flow ? 8 : 0)) * s, minHeight: 32 * s, gap: 12 * s, marginBottom: flow ? 6 * s : 0 }}>
        <View ref={head} tabIndex={-1} style={{ outlineWidth: 0 }}>
          <Text ref={focus} accessibilityRole="header" className="font-display text-title text-bone">
            {w.pausesTitle}
          </Text>
        </View>
        {flow ? presets : null}
      </View>
      <PanelClose testID="stops-close" onPress={onClose} paper={false} />
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator persistentScrollbar>
        {flow ? null : presets}
        {flow ? null : <SectionHeading title={w.pausesRound({ round })} testID="stops-round" />}
        <View className="flex-row flex-wrap" style={{ gap: 4 * s }}>
          {/* Where the phases flow, an opened phase stands alone with its steps in words, so they have the room; a tap on its name brings the seven back. */}
          {PAUSE_ROWS.filter((row) => !flow || opened == null || row.phase === opened).map((row) => (
            <Phase key={row.phase} row={row} now={now} here={row.phase === phase} open={opened === row.phase} flow={flow && opened == null} onOpen={() => setOpened(opened === row.phase ? null : row.phase)}>
              {opened === row.phase ? steps : null}
            </Phase>
          ))}
        </View>
      </ScrollView>
      {/* Where the phases flow (a phone), the row stands at the legend's right, so the round keeps its height. */}
      {flow ? (
        <View className="flex-row items-center justify-between">
          <Legend />
          <RevealWaitRow flow />
        </View>
      ) : (
        <>
          <RevealWaitRow flow={false} />
          <Legend />
        </>
      )}
    </View>
  );
}
