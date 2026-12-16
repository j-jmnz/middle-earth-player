// The Pauses panel, on every platform (docs/design-system-table.md, Pauses and Always use): the one place the player sets where the table pauses. It opens in the reading
// panels' frame, as the table settings do (table-layers.tsx), from a tap on the top bar's phase rail, the table menu's Pauses row, and on the web S and the Pauses button;
// `stopsPanel` (src/ui/pauses/panel-store.ts) says it is open. It is drawn as the settings are: a title, a Segmented of the four presets (play/phases/stop-presets.ts), a
// section heading that names the round (not on a short screen), and a row for each phase with its name in a row title's type and its steps in order (play/phases/pause-rows.ts). A step is a round
// mark with a one-word label: lit silver with two bars where the table pauses (the settings' own highlight, a switch that is on), a hollow ring where it passes, a dim silver with a lock where it always asks (planning and the quest
// commit). A tap on a step turns its pause on or off and writes the `stops` setting. The row of the phase the game is in is washed, and the step it is at wears a ring.
// A tap on a phase's name shows that phase's steps in words under it, from the turn reference (play/phases/carousel.ts): the round's reference, read one phase at a time.
// Where the frame is too short for the rows one under the other (a phone, which plays in landscape, or a low window) the frame is wide and the phases flow in lines, so the
// round shows without scrolling, and an opened phase stands alone with its words.
// Under the phases, above the legend (at its right where the phases flow), one row turns Hold each encounter card on or off: the After each reveal
// setting, Wait for a tap or Move on.
// It reads the game only while open: the round, the phase, the step the game is at, and an opened phase's steps.
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useStore } from "zustand";

import { useFocusRing } from "../../ui/focus-ring.ts";
import { LockMark, PauseMark } from "../../ui/pauses/marks.tsx";
import { SectionHeading } from "../../ui/section-heading.tsx";
import { Segmented } from "../../ui/segmented.tsx";
import { playSound } from "../../ui/sound/sound.ts";
import { rowSurface, selectedRingOf, selectedWash } from "../../ui/surfaces.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import type { ReduceContext } from "../../rules/engine/reduce.ts";
import { ruleTitle } from "../cards/ledger.ts";
import { phaseWords } from "../phases/carousel.ts";
import { PAUSE_ROWS, stepNow, stepSaid, type PauseRow, type PauseStep } from "../phases/pause-rows.ts";
import { pausesAt, PRESET_NOTES, PRESET_WORDS, presetChange, presetOf, stepChange, STOP_PRESETS, type PresetChoice } from "../phases/stop-presets.ts";
import type { TableStore } from "../store/store.ts";
import { CLOSE_CLEAR, PanelClose } from "./reading-panels.tsx";
import { usePanelFocus } from "./use-panel-focus.ts";

// Where the frame is short the panel is this wide at most (table-layers.tsx), so the phases flow three lines deep.
export const PAUSES_FLOW_MAX = 800;
// The frame height the seven rows need one under the other, with the title, the presets, the heading and the legend; under it the phases flow.
export const PAUSES_COLUMN_MIN = 740;
// The least width of the rows' layout: the phase's name and Combat's six steps on one line.
export const PAUSES_COLUMN_WIDTH = 410;
// The column of the phases' names, and a step's mark inside its 44 pt target.
const NAME = 92;
const MARK = 34;
const LEGEND = ["Pauses", "Passes", "Always asks"] as const;

const choose = (preset: PresetChoice) => {
  if (preset !== "custom") tableSettings.getState().update(presetChange(preset));
};
const tapStep = (id: string) => {
  playSound("ui.select");
  const { settings, update } = tableSettings.getState();
  update(stepChange(settings, id));
};

// The fill of a step that pauses: a switch's lit track.
function onFill(t: ReturnType<typeof useTableTokens>) {
  return { backgroundColor: t.accent, backgroundImage: `linear-gradient(180deg, ${t.depth === "light" ? t.primaryTop : t.accentHigh} 0%, ${t.accentDeep} 100%)` };
}

// Space turns a step as Enter does: a switch on the web presses on Enter only.
function spaceTaps(event: { nativeEvent: { key: string }; preventDefault: () => void }, id: string): void {
  if (event.nativeEvent.key !== " ") return;
  event.preventDefault();
  tapStep(id);
}

// What a screen reader hears for each preset: its word, then its one-line result.
const PRESET_SAID = Object.fromEntries(STOP_PRESETS.map((preset) => [preset, `${PRESET_WORDS[preset]}. ${PRESET_NOTES[preset]}`])) as Record<(typeof STOP_PRESETS)[number], string>;

// One step: its round mark in a 44 pt target and its one-word label. A locked step is not a control.
function Step({ row, step, pauses, now }: { row: PauseRow; step: PauseStep; pauses: boolean; now: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const on = step.locked || pauses;
  // A pause wears the settings' own highlight, the lit silver of a switch that is on (setting-switch.tsx), never the dock's gold; a locked step is the quieter silver line.
  const fill = step.locked ? { backgroundColor: t.accentLine } : pauses ? onFill(t) : { backgroundColor: "transparent" };
  const mark = (
    <View
      style={{ width: MARK * s, height: MARK * s, borderRadius: (MARK / 2) * s, alignItems: "center", justifyContent: "center", ...fill, borderWidth: on ? 0 : 2 * s, borderColor: t.muted, ...(now ? { boxShadow: selectedRingOf(t, 2) } : {}), ...ring.style }}
    >
      {step.locked ? <LockMark color={t.bone} /> : pauses ? <PauseMark color={t.onAccent} /> : null}
    </View>
  );
  const box = { width: touch(s, 44), height: touch(s, 44), alignItems: "center", justifyContent: "center" } as const;
  const said = `${stepSaid(row, step)}${now ? ". Now" : ""}`;
  return (
    <View testID={`stops-step-${step.id}`} className="items-center" style={{ width: touch(s, 44) }}>
      {step.locked ? (
        <View accessible accessibilityRole="text" accessibilityLabel={said} style={box}>
          {mark}
        </View>
      ) : (
        <Pressable {...ring.props} testID={`stops-switch-${step.id}`} collapsable={false} accessibilityRole="switch" accessibilityLabel={said} accessibilityState={{ checked: pauses }} aria-checked={pauses} onPress={() => tapStep(step.id)} onKeyDown={(event) => spaceTaps(event, step.id)} style={box}>
          {mark}
        </Pressable>
      )}
      <Text importantForAccessibility="no" aria-hidden className={now ? "text-label font-semibold underline" : "text-label"} numberOfLines={1} style={{ color: on || now ? t.bone : t.muted }}>
        {step.short}
      </Text>
    </View>
  );
}

// After each reveal (table-settings.ts, revealWait) as one row of the panel, under the round: a step's round mark, lit with two bars while each revealed encounter
// card waits for Continue, a hollow ring while the run moves on by itself. The same setting as the Settings row (docs/design-system-table.md, Motion, Reveal).
const tapRevealWait = () => {
  playSound("ui.select");
  const { settings, update } = tableSettings.getState();
  update({ revealWait: settings.revealWait === "tap" ? "auto" : "tap" });
};

function RevealWaitRow({ flow }: { flow: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const holds = useStore(tableSettings, (state) => state.settings.revealWait === "tap");
  const mark = { width: MARK * s, height: MARK * s, borderRadius: (MARK / 2) * s, alignItems: "center", justifyContent: "center", ...(holds ? onFill(t) : { backgroundColor: "transparent", borderWidth: 2 * s, borderColor: t.muted }), ...ring.style } as const;
  return (
    <Pressable
      {...ring.props}
      testID="stops-reveal-wait"
      accessibilityRole="switch"
      accessibilityLabel="Hold each encounter card"
      accessibilityHint="Each revealed encounter card waits for Continue"
      accessibilityState={{ checked: holds }}
      aria-checked={holds}
      onPress={tapRevealWait}
      onKeyDown={(event) => {
        if (event.nativeEvent.key !== " ") return;
        event.preventDefault();
        tapRevealWait();
      }}
      className="flex-row items-center rounded-item"
      style={{ ...(flow ? {} : rowSurface(false, t)), marginTop: flow ? 0 : 4 * s, paddingLeft: 10 * s, paddingRight: 4 * s, minHeight: touch(s, 44), gap: flow ? 4 * s : 10 * s }}
    >
      <Text className="text-body font-semibold" numberOfLines={1} style={{ ...(flow ? {} : { flex: 1 }), color: holds ? t.bone : t.muted }}>
        Hold each encounter card
      </Text>
      <View style={{ width: touch(s, 44), height: touch(s, 44), alignItems: "center", justifyContent: "center" }}>
        <View style={mark}>{holds ? <PauseMark color={t.onAccent} /> : null}</View>
      </View>
    </Pressable>
  );
}

// What the three marks mean, in one line at the panel's foot: each mark as a step draws it, small.
function Legend() {
  const t = useTableTokens();
  const s = useUiScale();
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
      {LEGEND.map((word, at) => (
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
  // The same list for the same game (phaseWords keeps it), so a change elsewhere in the store draws nothing here.
  const steps = useStore(store, (state) => phaseWords(state.game, ctx, phase, ruleTitle));
  const marks = (PAUSE_ROWS.find((row) => row.phase === phase)?.steps ?? []).map((step) => `${step.short}: ${step.title.charAt(0).toLowerCase()}${step.title.slice(1)}`).join(" \u00B7 ");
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
function Phase({ row, now, here, open, flow, onOpen, children }: { row: PauseRow; now: string | null; here: boolean; open: boolean; flow: boolean; onOpen: () => void; children?: React.ReactNode }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  return (
    <View testID={here ? "stops-now" : undefined} className="rounded-item" style={{ ...(flow ? {} : { width: "100%" }), ...(here ? selectedWash(t) : rowSurface(false, t)) }}>
      <View className="flex-row items-center" style={{ paddingVertical: 4 * s, paddingLeft: 10 * s, paddingRight: 4 * s }}>
        <Pressable
          {...ring.props}
          testID={`stops-phase-${row.phase.toLowerCase()}`}
          accessibilityRole="button"
          accessibilityLabel={row.phase}
          accessibilityHint="Shows what happens in this phase"
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={onOpen}
          className="flex-row items-center"
          style={{ width: NAME * s, minHeight: touch(s, 44), gap: 6 * s, ...ring.style }}
        >
          <Text className="text-body font-semibold" numberOfLines={1} style={{ color: here || open ? t.bone : t.muted }}>
            {row.phase}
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
      <Segmented options={STOP_PRESETS} value={choice} onChange={choose} testIDPrefix="stops-preset" accessibilityLabel="How often the table pauses" stretch words={PRESET_WORDS} labels={PRESET_SAID} />
    </View>
  );
  return (
    <View testID="stops-panel" collapsable={false} style={{ flexShrink: 1, ...(height != null ? { height } : {}) }}>
      {/* On a short screen the presets share the title's line and the round is not named, so the phases keep the height. */}
      <View className="flex-row items-center" style={{ paddingRight: (CLOSE_CLEAR + (flow ? 8 : 0)) * s, minHeight: 32 * s, gap: 12 * s, marginBottom: flow ? 6 * s : 0 }}>
        <View ref={head} tabIndex={-1} style={{ outlineWidth: 0 }}>
          <Text ref={focus} accessibilityRole="header" className="font-display text-title text-bone">
            Pauses
          </Text>
        </View>
        {flow ? presets : null}
      </View>
      <PanelClose testID="stops-close" onPress={onClose} paper={false} />
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator persistentScrollbar>
        {flow ? null : presets}
        {flow ? null : <SectionHeading title={`Round ${round}`} testID="stops-round" />}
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
