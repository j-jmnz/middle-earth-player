// The table's settings, a night side panel from the menu's Table settings (docs/design-system-table.md, Reading panels): the settings a player changes during a game
// (settings-catalog.ts, PANEL_GROUPS), the Settings pages' own rows (setting-row.tsx) in groups with a section heading each. It opens in the reading panels' frame (reading-panels.tsx).
import { useRef, type ComponentRef } from "react";
import { ScrollView, View, type Pressable } from "react-native";

import { TextButton } from "../../ui/buttons.tsx";
import { SectionHeading } from "../../ui/section-heading.tsx";
import { scenarioMusicLine } from "../../ui/sound/own-music.ts";
import type { TableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useMovedFocus } from "../../ui/use-open-focus.ts";
import { useWords } from "../../ui/words/index.ts";
import { OpenRow } from "./music/open-row.tsx";
import { ScenarioMusicPicker, type TableScenario } from "./music/scenario-picker.tsx";
import { CLOSE_CLEAR, PanelClose } from "./reading-panels.tsx";
import { SettingRow } from "./setting-row.tsx";
import { PANEL_BARE_ROWS, panelGroupsFor } from "./settings-catalog.ts";
import { SETTINGS_PLATFORM } from "./settings-platform.ts";
import { useKeepRow } from "./use-keep-row.ts";
import { usePanelFocus } from "./use-panel-focus.ts";

// A table with one hand on it: no Show both players row.
const ONE_PLAYER = { ...SETTINGS_PLATFORM, bothPlayers: false };

/**
 * Under a left-aligned title, with All settings beside it (it opens Settings; the game is saved), so no player scrolls the rows to reach it; it moves under the title where the two do
 * not fit on one line. The rows whose name says what they do draw no line under it (PANEL_BARE_ROWS). Automatic Responses shows only while its list has an entry, and a group with no
 * row shows no heading (panelGroupsFor). A new Text and button size resizes every row, so the scroll keeps that row where it was (use-keep-row.ts). The round ✕ closes the panel. Text
 * and switches only; nothing here sends an intent. Music for this scenario opens over the rows (`music`), which stay mounted, so its Back finds them scrolled where they were.
 */
export function SettingsPanel({
  settings,
  always,
  onChange,
  onAllSettings,
  onClose,
  online = false,
  twoHanded = false,
  scenario,
  music,
  onMusic,
}: {
  settings: TableSettings;
  // The free Responses set to Always, by name: tap to have the table ask again.
  always: readonly { effectId: string; label: string }[];
  onChange: (change: Partial<TableSettings>) => void;
  onAllSettings: () => void;
  onClose: () => void;
  // An online table: the Online table group comes first (settings-catalog.ts, ONLINE_ROWS).
  online?: boolean;
  // One player holds both hands: only then does Show both players change this table.
  twoHanded?: boolean;
  scenario: TableScenario;
  // Whether Music for this scenario is open, and the row and the Back that open and close it.
  music: boolean;
  onMusic: (open: boolean) => void;
}) {
  const s = useUiScale();
  const w = useWords();
  const focus = usePanelFocus();
  // Back from Music for this scenario returns to its row; opening it goes to the picker's own title (usePanelFocus there), since the row is hidden by then.
  const musicRow = useRef<ComponentRef<typeof Pressable>>(null);
  useMovedFocus(musicRow, music ? "picker" : "rows");
  const { panel, scroll, hold, onScroll, onPanelLayout, onViewLayout, onContentSize, onGroupLayout, onRowLayout } = useKeepRow();
  const change = (next: Partial<TableSettings>) => {
    if (next.uiScale !== undefined && next.uiScale !== settings.uiScale) hold();
    onChange(next);
  };
  return (
    <View style={{ flexShrink: 1 }}>
      {music ? <ScenarioMusicPicker settings={settings} scenario={scenario} onChange={onChange} onBack={() => onMusic(false)} onClose={onClose} /> : null}
      <View ref={panel} testID="settings-panel" collapsable={false} style={{ flexShrink: 1, display: music ? "none" : "flex" }} onLayout={onPanelLayout}>
        <View className="flex-row flex-wrap items-center justify-between" style={{ paddingRight: CLOSE_CLEAR * s, columnGap: 8 * s }}>
          <Text ref={focus} accessibilityRole="header" className="font-display text-title text-bone">
            {w.menuSettings}
          </Text>
          {/* The word lines up with the title's left edge when it wraps under it: a text button pads its own target, and its right pad keeps the word clear of the ✕. */}
          <View className="-ml-3">
            <TextButton tone="accent" label={w.panelAllSettings} accessibilityLabel={w.a11yOpensSettingsLeaves({ label: w.panelAllSettings })} testID="settings-all" onPress={onAllSettings} />
          </View>
        </View>
        <PanelClose testID="settings-close" onPress={onClose} paper={false} />
        <ScrollView
          ref={scroll}
          style={{ flexGrow: 0, flexShrink: 1 }}
          showsVerticalScrollIndicator
          persistentScrollbar
          scrollEventThrottle={16}
          onScroll={onScroll}
          onLayout={onViewLayout}
          onContentSizeChange={onContentSize}
        >
          <View style={{ gap: 4 * s }} testID="settings-rows">
            {panelGroupsFor(twoHanded ? SETTINGS_PLATFORM : ONE_PLAYER, always.length > 0, online, w).map((group) => (
              <View key={group.id} testID={`settings-group-${group.id}`} onLayout={group.rows.includes("scale") ? onGroupLayout : undefined}>
                <SectionHeading title={group.title} />
                {group.rows.map((id) => {
                  if (id === "scenarioMusic") return <OpenRow key={id} pressRef={musicRow} testID="settings-table-music" title={w.tableMusicTitle} detail={scenarioMusicLine(settings, scenario.id, w)} dim={!settings.music} onPress={() => onMusic(true)} />;
                  const row = <SettingRow key={id} id={id} bare={PANEL_BARE_ROWS.includes(id)} settings={settings} onChange={change} always={always} testPrefix="settings" />;
                  // The size row tells the scroll where it is, so a new size leaves it under the player's finger.
                  return id === "scale" ? (
                    <View key={id} onLayout={onRowLayout}>
                      {row}
                    </View>
                  ) : (
                    row
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
