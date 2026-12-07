// The Pauses panel over the table, on every platform (docs/design-system-table.md, Pauses and Always use): the four presets as one row of chips (play/phases/stop-presets.ts)
// over the round, one row for each phase with its steps in order (play/phases/pause-rows.ts). A step is a round mark with a one-word label: gold with two bars where the table
// pauses, a hollow ring where it passes, bone with a lock where it always asks (planning and the quest commit). A tap on a step turns its pause on or off and writes the same
// `stops` setting as the phase carousel's switches. The row of the phase the game is in is washed, and the step it is at wears a ring.
// On a short screen (a phone, which plays in landscape) the rows stand in two columns and the presets share the title's line, so the round shows with little scrolling.
// On a wide window it stands at the table block's left edge over a light scrim so the dock and the rows beside it stay visible; on a narrow one it is centred over the usual one. It is no
// taller than the window less its margins: the rows scroll under the title. The scrim is not a tab stop (Close is the one); Escape, S, the scrim and Close shut it, and on the
// web no other key reaches the table (play/canvas/table-keys.ts). It reads the game only while open, and only the step the game is at.
import { useEffect, useRef, type ComponentRef } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { CloseButton } from "../../ui/buttons.tsx";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { LockMark, PauseMark } from "../../ui/pauses/marks.tsx";
import { stopsPanel } from "../../ui/pauses/panel-store.ts";
import { CONTAINER_RADIUS } from "../../ui/radius.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { floatingSurface, rowSurface, selectedRingOf, selectedWash } from "../../ui/surfaces.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { radioKey } from "../../ui/web/radio-keys.ts";
import { PAUSE_ROWS, PAUSES_SHORT, stepNow, stepSaid, type PauseRow, type PauseStep } from "../phases/pause-rows.ts";
import { pausesAt, PRESET_NOTES, PRESET_WORDS, presetChange, presetOf, stepChange, STOP_PRESETS, type PresetChoice, type StopPreset } from "../phases/stop-presets.ts";
import type { TableStore } from "../store/store.ts";
import { settingsPanelWidth } from "./settings-panel-width.ts";

// From this block width the panel stands at the left edge and lets the table show; under it the panel is centred.
const PAUSES_WIDE = 1000;
// The panel's widest: the phase's name and Combat's six steps on one line. On a narrower screen Combat's steps wrap.
const PANEL_MAX = 420;
// On a short screen (PAUSES_SHORT) the rows stand in two columns, in a panel this wide at most.
const SHORT_MAX = 800;
// The rows of the first column on a short screen: Resource, Planning, Quest and Travel; the second holds Encounter, Combat and Refresh.
const FIRST_COLUMN = 4;
// The columns share the width by their longest rows: three steps in the first (Quest), six in the second (Combat).
const FIRST_FLEX = 5;
const SECOND_FLEX = 8;
// The column of the phases' names, and a step's mark inside its 44 pt target.
const NAME = 96;
const MARK = 34;
const LEGEND = ["Pauses", "Passes", "Always asks"] as const;

const close = () => stopsPanel.getState().set(false);
const choose = (preset: StopPreset) => tableSettings.getState().update(presetChange(preset));
const tapStep = (id: string) => {
  playSound("ui.select");
  const { settings, update } = tableSettings.getState();
  update(stepChange(settings, id));
};

// Space turns a step as Enter does: a switch on the web presses on Enter only.
function spaceTaps(event: { nativeEvent: { key: string }; preventDefault: () => void }, id: string): void {
  if (event.nativeEvent.key !== " ") return;
  event.preventDefault();
  tapStep(id);
}

type Node = { focus: () => void };

// The presets: one radio group in a row that wraps. The group is one Tab stop (the chosen chip, or the first under Custom); the arrows move the choice and select it.
function PresetChips({ choice }: { choice: PresetChoice }) {
  const t = useTableTokens();
  const s = useUiScale();
  const nodes = useRef<(Node | null)[]>([]);
  const chosen = STOP_PRESETS.findIndex((preset) => preset === choice);
  const pick = (index: number) => {
    const preset = STOP_PRESETS[index];
    if (!preset) return;
    if (preset !== choice) playSound("ui.select");
    choose(preset);
  };
  return (
    <View
      testID="stops-presets"
      accessibilityRole="radiogroup"
      accessibilityLabel="How often the table pauses"
      className="flex-row flex-wrap"
      style={{ gap: 6 * s }}
      onKeyDown={(event) => {
        const next = radioKey(event.nativeEvent.key, chosen, STOP_PRESETS.length);
        if (next === null) return;
        event.preventDefault();
        nodes.current[next]?.focus();
        pick(next);
      }}
    >
      {STOP_PRESETS.map((preset, index) => {
        const selected = preset === choice;
        const first = chosen < 0 && index === 0;
        return (
          <Pressable
            key={preset}
            ref={(node) => {
              nodes.current[index] = node;
            }}
            testID={`stops-preset-${preset}`}
            collapsable={false}
            accessibilityRole="radio"
            accessibilityLabel={PRESET_WORDS[preset]}
            accessibilityHint={PRESET_NOTES[preset]}
            accessibilityState={{ selected, checked: selected }}
            aria-checked={selected}
            tabIndex={selected || first ? 0 : -1}
            onPress={() => pick(index)}
          >
            {({ pressed }) => (
              <View className="justify-center" style={{ minHeight: touch(s, 44), paddingHorizontal: 14 * s, borderRadius: 22 * s, ...(selected ? { ...rowSurface(false, t), ...selectedWash(t), boxShadow: selectedRingOf(t, 1.5) } : rowSurface(pressed, t)) }}>
                <Text className={selected ? "text-body font-semibold" : "text-body"} style={{ color: selected ? t.bone : t.muted }}>
                  {PRESET_WORDS[preset]}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

// One step: its round mark in a 44 pt target and its one-word label. A locked step is not a control.
function Step({ row, step, pauses, now }: { row: PauseRow; step: PauseStep; pauses: boolean; now: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const on = step.locked || pauses;
  const fill = step.locked ? t.bone : pauses ? t.phase : "transparent";
  const mark = (
    <View
      style={{ width: MARK * s, height: MARK * s, borderRadius: (MARK / 2) * s, alignItems: "center", justifyContent: "center", backgroundColor: fill, borderWidth: on ? 0 : 2 * s, borderColor: t.muted, ...(now ? { boxShadow: selectedRingOf(t, 2) } : {}), ...ring.style }}
    >
      {step.locked ? <LockMark color={t.night} /> : pauses ? <PauseMark color={t.onPhase} /> : null}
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

// Some of the round's rows, one under the other: a row for each phase, the game's own washed.
function Rows({ rows, now, phase, flex }: { rows: readonly PauseRow[]; now: string | null; phase: string; flex?: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  return (
    <View style={{ flex, gap: 4 * s }}>
      {rows.map((row) => {
        const here = row.phase === phase;
        return (
          <View key={row.phase} testID={here ? "stops-now" : undefined} className="flex-row items-center rounded-item" style={{ paddingVertical: 6 * s, paddingLeft: 10 * s, ...(here ? selectedWash(t) : rowSurface(false, t)) }}>
            <Text accessibilityRole="header" className="font-display text-label uppercase" style={{ width: NAME * s, color: here ? t.bone : t.muted, letterSpacing: 0.4 * s }}>
              {row.phase}
            </Text>
            <View className="flex-1 flex-row flex-wrap">
              {row.steps.map((step) => (
                <Step key={step.id} row={row} step={step} pauses={!step.locked && pausesAt({ stopsOn, stops }, step.id)} now={step.id === now} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// What the three marks mean, in one line under the rows: each mark as a step draws it, small.
function Legend() {
  const t = useTableTokens();
  const s = useUiScale();
  const dot = { width: 18 * s, height: 18 * s, borderRadius: 9 * s, alignItems: "center", justifyContent: "center" } as const;
  const marks = [
    <View key="pauses" style={{ ...dot, backgroundColor: t.phase }}>
      <PauseMark color={t.onPhase} small />
    </View>,
    <View key="passes" style={{ ...dot, borderWidth: 2 * s, borderColor: t.muted }} />,
    <View key="asks" style={{ ...dot, backgroundColor: t.bone }}>
      <LockMark color={t.night} small />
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

function PausesSheet({ store }: { store: TableStore }) {
  const t = useTableTokens();
  const s = useUiScale();
  const { width: screen, height } = useWindowDimensions();
  // The panel stands on the table's block (docs/design-system-table.md, Wide window): the fit frame's side insets are the margin beside it.
  const insets = useSafeAreaInsets();
  const width = screen - insets.left - insets.right;
  const choice = useStore(tableSettings, (state) => presetOf(state.settings));
  // Read here so only an open panel looks at the game.
  const now = useStore(store, (state) => stepNow(state.game));
  const phase = useStore(store, (state) => state.game.phase);
  const wide = width >= PAUSES_WIDE;
  const short = height < PAUSES_SHORT;
  const margin = (wide ? 16 : 8) * s;
  const room = width - 2 * margin;
  const tall = wide ? Math.max(settingsPanelWidth(width, s, room), Math.min(room, PANEL_MAX * s)) : Math.min(room, PANEL_MAX * s);
  const panel = short ? Math.min(room, SHORT_MAX * s) : tall;
  // The focus goes to the title when the panel opens, before the Modal's trap would take the first focusable thing, the scrim: Enter and Space then close nothing.
  const head = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    head.current?.focus();
  }, []);
  const title = (
    <View ref={head} tabIndex={-1} accessible style={{ outlineWidth: 0 }}>
      <Text accessibilityRole="header" className="font-display text-title text-bone">
        Pauses
      </Text>
    </View>
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 justify-center" style={{ paddingVertical: insets.top + margin, paddingLeft: insets.left + margin, paddingRight: insets.right + margin, alignItems: wide ? "flex-start" : "center" }}>
        <View testID="stops-panel" accessibilityViewIsModal style={{ zIndex: 1, width: panel, maxHeight: height - 2 * (insets.top + margin), ...floatingSurface(t), borderRadius: CONTAINER_RADIUS * s, paddingHorizontal: 12 * s, paddingTop: 12 * s, paddingBottom: 14 * s }}>
          <View className="flex-row items-center justify-between" style={{ marginBottom: 8 * s, paddingLeft: 4 * s, gap: 12 * s }}>
            {title}
            {short ? (
              <View className="flex-1">
                <PresetChips choice={choice} />
              </View>
            ) : null}
            <CloseButton testID="stops-close" onPress={close} />
          </View>
          {/* The title, Close and the legend stay; the presets and the rows scroll between them in a window too short for them. */}
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator>
            {short ? null : (
              <View style={{ marginBottom: 10 * s }}>
                <PresetChips choice={choice} />
              </View>
            )}
            {short ? (
              <View className="flex-row" style={{ gap: 4 * s }}>
                <Rows rows={PAUSE_ROWS.slice(0, FIRST_COLUMN)} now={now} phase={phase} flex={FIRST_FLEX} />
                {/* The second column is the shorter one: the legend stands under it, so it costs the rows no height. */}
                <View style={{ flex: SECOND_FLEX }}>
                  <Rows rows={PAUSE_ROWS.slice(FIRST_COLUMN)} now={now} phase={phase} />
                  <Legend />
                </View>
              </View>
            ) : (
              <View>
                <Rows rows={PAUSE_ROWS} now={now} phase={phase} />
              </View>
            )}
          </ScrollView>
          {short ? null : <Legend />}
        </View>
        {/* After the panel in the tree, under it on the screen: the web Modal moves the focus to the first thing in the tree, and that must not be the scrim. */}
        <Pressable testID="stops-scrim" focusable={false} tabIndex={-1} accessibilityRole="button" accessibilityLabel="Close the Pauses panel" onPress={close} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: wide ? 0.4 : 0.72, zIndex: 0 }} />
      </View>
    </Modal>
  );
}

/** The Pauses panel: nothing until it is open, so a closed table subscribes to nothing of it. Mounted with the table menu (src/screens/table/update-menu.tsx). */
export function PausesPanel({ store }: { store: TableStore }) {
  const open = useStore(stopsPanel, (state) => state.open);
  return open ? <PausesSheet store={store} /> : null;
}
