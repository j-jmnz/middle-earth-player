// The table menu on the web and the desktop: the phone's table-menu.tsx (metro.config.js serves this file in its place on the web platform only, and it
// imports the phone's by its own name). Its rows come from table-menu-items.canvaskit.ts, which adds Keyboard shortcuts; a tap on Keyboard shortcuts closes the menu and opens the
// list of the table's keys over the table, as the ? key does (src/play/chrome/web/shortcut-sheet.tsx; docs/design-system-table.md, Table menu). Every other row goes to the
// caller's onSelect. The menu button gains the Pauses button at its left on a window 1100 pt wide or more (docs/design-system-table.md, Pauses and Always use).
import { Pressable, useWindowDimensions, View } from "react-native";
import type { ComponentProps } from "react";
import { useStore } from "zustand";

import { PauseMark } from "../../ui/pauses/marks.tsx";
import { stopsPanel } from "../../ui/pauses/panel-store.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { glassSurface } from "../../ui/surfaces.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { usePadActive } from "../../ui/web/gamepad/pad-store.ts";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { offNow } from "../choice/dock/pause-dock.ts";
import { pauseTrail, trailWords } from "../phases/pause-trail.ts";
import { presetOf, presetWord } from "../phases/stop-presets.ts";
import { MenuButton as PhoneMenuButton, TableMenu as PhoneTableMenu } from "./table-menu";
import { KEYS_ROW_ID } from "./table-menu-items.canvaskit.ts";
import type { MenuItemId } from "./table-menu-items.ts";

// From this window width the top bar has room for the Pauses button beside the menu's: its right zone is wider than the two by far (top-bar-layout.ts, barZones).
const STOPS_BUTTON_WIDTH = 1100;

const togglePauses = () => {
  playSound("ui.confirm");
  stopsPanel.getState().set(!stopsPanel.getState().open);
};

// The Pauses button: a glass capsule with the pause mark in the accent and a few words. While the table passes steps for the player the words are what it passed since the
// player's last answer and the pause it reaches next ("Passed 3 windows \u00B7 Next: Shadow"), or the pause the player just turned off from the dock ("Pause off: Shadow"); otherwise they are the preset's name. A screen reader hears "Pauses" first.
function PausesButton() {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const preset = useStore(tableSettings, (state) => presetWord(presetOf(state.settings), w));
  const on = useStore(tableSettings, (state) => state.settings.stopsOn);
  // A pause turned off from the dock is said only while the setting still has it off (pause-dock.ts, offNow).
  const off = useStore(pauseTrail, (state) => state.off);
  const offWord = useStore(tableSettings, (state) => offNow(off, state.settings)?.word ?? null);
  const said = useStore(pauseTrail, (state) => trailWords(state.passed, state.next, offWord, w));
  // With Pauses off the table still passes the combat windows of a round with no enemy (stops.ts): that is not the player's setting at work, so it is not counted here.
  const trail = on ? said : null;
  const open = useStore(stopsPanel, (state) => state.open);
  const words = trail ?? preset;
  return (
    <Pressable testID="stops-button" accessibilityRole="button" accessibilityLabel={w.a11yPausesNamed({ name: words })} accessibilityHint={w.a11yPausesHint} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={togglePauses}>
      {({ pressed }) => (
        <View className="flex-row items-center" style={{ minHeight: touch(s, 44), paddingHorizontal: 14 * s, gap: 8 * s, borderRadius: 22 * s, ...glassSurface(pressed, t) }}>
          <PauseMark color={t.accent} />
          <Text testID="stops-button-words" className="text-label font-semibold" numberOfLines={1} style={{ color: open ? t.accent : t.bone }}>
            {words}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** The menu button, with the Pauses button at its left on a wide window; the menu button stays at the bar's right edge, where it is on the phone. */
export function MenuButton(props: ComponentProps<typeof PhoneMenuButton>) {
  const { width } = useWindowDimensions();
  const s = useUiScale();
  if (width < STOPS_BUTTON_WIDTH) return <PhoneMenuButton {...props} />;
  return (
    <View className="flex-row items-center" style={{ gap: 8 * s }}>
      <PausesButton />
      <PhoneMenuButton {...props} />
    </View>
  );
}

export function TableMenu({ onSelect, onClose, nav, ...props }: ComponentProps<typeof PhoneTableMenu>) {
  const pad = usePadActive();
  const told = { ...nav, pad };
  // The phone's menu types its rows by the phone's ids; on the web the list holds one more (table-menu-items.canvaskit.ts).
  const select = (id: MenuItemId | typeof KEYS_ROW_ID) => {
    if (id !== KEYS_ROW_ID) {
      onSelect(id);
      return;
    }
    onClose();
    shortcutSheet.getState().set(true);
  };
  return <PhoneTableMenu {...props} nav={told} onClose={onClose} onSelect={select} />;
}
