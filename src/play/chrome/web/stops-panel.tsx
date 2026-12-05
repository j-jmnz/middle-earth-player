// The Stops panel the S key, the table menu's Stops row and the Stops button open over the table on the web and the desktop (docs/design-system-table.md, Stops and
// Always use): the four presets as one radio group (play/phases/stop-presets.ts) over the round's action windows (STOP_POINTS) in round order under their phases, each a switch
// that writes the same `stops` setting as the phase carousel's; under Every window the list gives way to one paragraph, since every window asks and a switch would do nothing.
// On a wide window it stands at the table block's left edge over a light scrim so the dock and the rows beside it stay visible; on a narrow one it is centred over the usual one. It is no taller
// than the window less 16 pt each side: the list scrolls under the title. The scrim is not a tab stop (Close is the one); Escape, S, the scrim and Close shut it; Tab, the arrows,
// Enter and Space work its controls, and no other key reaches the table (play/canvas/table-keys.ts). It reads the game only while open, and only the window the game is at. The
// phone has no such panel: its carousel keeps its own switches.
import { Fragment } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { CloseButton } from "../../../ui/buttons.tsx";
import { CONTAINER_RADIUS } from "../../../ui/radius.ts";
import { SettingSwitch } from "../../../ui/setting-switch.tsx";
import { floatingSurface } from "../../../ui/surfaces.ts";
import { tableSettings, toggleStop } from "../../../ui/table-settings.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { stopsPanel } from "../../../ui/web/stops-store.ts";
import { windowPoint } from "../../phases/rail.ts";
import { presetChange, presetOf, type StopPreset } from "../../phases/stop-presets.ts";
import { markedStop, stopHint, stopRows, type StopRow } from "../../phases/stop-groups.ts";
import { PresetRadios } from "./preset-radios.tsx";
import { settingsPanelWidth } from "../settings-panel-width.ts";
import type { TableStore } from "../../store/store.ts";

// From this block width the panel stands at the left edge and lets the table show; under it the panel is centred.
export const STOPS_WIDE = 1000;
export const PLANNING_LINE = "Planning, the quest commit, Responses and target choices always ask.";
export const CUSTOM_LINE = "Custom: your own windows, set below.";
export const EVERY_LINE = "Every window where a card can be played asks. Combat's first two windows pass when no enemy attacks. Choose another preset to pick the windows.";
// The room left of a row's switch for the Now marker: its bar and its word.
const GUTTER = 40;

const close = () => stopsPanel.getState().set(false);
const choose = (preset: StopPreset) => tableSettings.getState().update(presetChange(preset));
const rows = stopRows();

// One window: its switch (the carousel's row, on night) with the phase it belongs to and its note heard with it; the one the game is at wears a bar and the word "Now" beside its title.
function StopSwitch({ row, on, now }: { row: StopRow; on: boolean; now: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={`stops-row-${row.id}`} style={{ paddingLeft: GUTTER * s }}>
      {now ? (
        <View testID="stops-now" importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 4 * s, bottom: 4 * s, flexDirection: "row", alignItems: "center", gap: 6 * s }}>
          <View style={{ width: 3 * s, alignSelf: "stretch", borderRadius: 2 * s, backgroundColor: t.accent }} />
          <Text className="text-label font-semibold" style={{ color: t.accent }}>
            Now
          </Text>
        </View>
      ) : null}
      <SettingSwitch
        label={row.title}
        detail={row.note}
        hint={`${now ? "Now. " : ""}${stopHint(row)}`}
        value={on}
        onChange={() => tableSettings.getState().update({ stops: toggleStop(tableSettings.getState().settings.stops, row.id) })}
        testID={`stops-switch-${row.id}`}
      />
    </View>
  );
}

// The windows in round order under their phase, the Combat ones under their attack step.
function StopList({ stops, now }: { stops: readonly string[]; now: string | null }) {
  const t = useTableTokens();
  const s = useUiScale();
  return rows.map((row, at) => (
    <Fragment key={row.id}>
      {at === 0 || rows[at - 1]?.phase !== row.phase ? (
        <Text accessibilityRole="header" className="font-display text-body uppercase" style={{ color: t.bone, letterSpacing: 0.6 * s, marginTop: 14 * s }}>
          {row.phase}
        </Text>
      ) : null}
      {row.heading && rows[at - 1]?.heading !== row.heading ? (
        <Text className="text-label font-semibold" style={{ color: t.muted, marginTop: 6 * s }}>
          {row.heading}
        </Text>
      ) : null}
      <StopSwitch row={row} on={stops.includes(row.id)} now={now === row.id} />
    </Fragment>
  ));
}

// The window the game is at, as one of STOP_POINTS or null; read here so only an open panel looks at the game.
function useNowStop(store: TableStore): string | null {
  return useStore(store, (state) => markedStop(windowPoint(state.game)?.id));
}

function StopsSheet({ store }: { store: TableStore }) {
  const t = useTableTokens();
  const s = useUiScale();
  const { width: screen, height } = useWindowDimensions();
  // The panel stands on the table's block (docs/design-system-table.md, Wide window): the fit frame's side insets are the margin beside it.
  const insets = useSafeAreaInsets();
  const width = screen - insets.left - insets.right;
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  const stops = useStore(tableSettings, (state) => state.settings.stops);
  const now = useNowStop(store);
  const choice = presetOf({ stopsOn, stops });
  const wide = width >= STOPS_WIDE;
  const panel = wide ? settingsPanelWidth(width, s, width - 32 * s) : Math.min(width - 32 * s, 460 * s);
  const quiet = { color: t.muted };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 justify-center" style={{ padding: 16 * s, paddingLeft: insets.left + 16 * s, paddingRight: insets.right + 16 * s, alignItems: wide ? "flex-start" : "center" }}>
        <Pressable testID="stops-scrim" focusable={false} accessibilityRole="button" accessibilityLabel="Close the Stops panel" onPress={close} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: wide ? 0.4 : 0.72 }} />
        <View
          testID="stops-panel"
          accessibilityViewIsModal
          style={{ width: panel, maxHeight: height - 32 * s, ...floatingSurface(t), borderRadius: CONTAINER_RADIUS * s, paddingHorizontal: 16 * s, paddingTop: 14 * s, paddingBottom: 12 * s }}
        >
          <View className="flex-row items-center justify-between" style={{ marginBottom: 10 * s }}>
            <Text accessibilityRole="header" className="font-display text-title text-bone">
              Stops
            </Text>
            <CloseButton testID="stops-close" onPress={close} />
          </View>
          {/* The title and Close stay; the presets and the list scroll under them in a short window. */}
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator>
            <PresetRadios choice={choice} onChange={choose} />
            {choice === "custom" || choice === "every" ? (
              <Text testID="stops-preset-note" className="text-label" style={{ ...quiet, marginTop: 8 * s }}>
                {choice === "custom" ? CUSTOM_LINE : EVERY_LINE}
              </Text>
            ) : null}
            {choice === "every" ? null : <StopList stops={stops} now={now} />}
            <Text testID="stops-always" className="text-label" style={{ ...quiet, marginTop: 14 * s }}>
              {PLANNING_LINE}
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** The Stops panel: nothing until it is open, so a closed table subscribes to nothing of it. Mounted by the web table gate (play/canvas/table-canvas.tsx). */
export function StopsPanel({ store }: { store: TableStore }) {
  const open = useStore(stopsPanel, (state) => state.open);
  return open ? <StopsSheet store={store} /> : null;
}

