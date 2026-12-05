// The table menu on the web and the desktop: the phone's table-menu.tsx (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name). Its rows come from table-menu-items.canvaskit.ts, which adds Stops and Keyboard shortcuts; a tap on Keyboard shortcuts closes the menu and opens the
// list of the table's keys over the table, as the ? key does (src/play/chrome/web/shortcut-sheet.tsx), and a tap on Stops opens the Stops panel, as the S key does (web/stops-panel.tsx;
// docs/design-system-table.md, Table menu). Every other row goes to the caller's onSelect. The menu button gains a Stops text button at its left on a window 1100 pt wide or more.
import { useWindowDimensions, View } from "react-native";
import type { ComponentProps } from "react";
import { useStore } from "zustand";

import { TextButton } from "../../ui/buttons.tsx";
import { presetOf, presetWord } from "../phases/stop-presets.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { MenuButton as PhoneMenuButton, TableMenu as PhoneTableMenu } from "./table-menu";
import { KEYS_ROW_ID, STOPS_ROW_ID } from "./table-menu-items.canvaskit.ts";
import type { MenuItemId } from "./table-menu-items.ts";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { stopsPanel } from "../../ui/web/stops-store.ts";

// From this window width the top bar has room for the Stops button beside the menu's: its right zone is wider than the button's 44 pt by far (top-bar-layout.ts, barZones).
export const STOPS_BUTTON_WIDTH = 1100;

/** The menu button, with a Stops button at its left on a wide window; the button stays at the bar's right edge, where it is on the phone. */
export function MenuButton(props: ComponentProps<typeof PhoneMenuButton>) {
  const { width } = useWindowDimensions();
  const stopsOn = useStore(tableSettings, (state) => state.settings.stopsOn);
  // The preset's name carries the state, so the button never says it by its colour alone.
  const preset = useStore(tableSettings, (state) => presetWord(presetOf(state.settings)));
  const open = useStore(stopsPanel, (state) => state.open);
  if (width < STOPS_BUTTON_WIDTH) return <PhoneMenuButton {...props} />;
  return (
    <View className="flex-row items-center">
      <TextButton
        small
        testID="stops-button"
        label={`Stops: ${preset}`}
        tone={stopsOn ? "accent" : "bone"}
        expanded={open}
        accessibilityLabel={`Stops: ${preset}`}
        accessibilityHint="Opens the panel where you choose the windows the table stops at"
        onPress={() => stopsPanel.getState().set(true)}
      />
      <PhoneMenuButton {...props} />
    </View>
  );
}

export function TableMenu({ onSelect, onClose, ...props }: ComponentProps<typeof PhoneTableMenu>) {
  // The phone's menu types its rows by the phone's ids; on the web the list holds two more (table-menu-items.canvaskit.ts).
  const select = (id: MenuItemId | typeof KEYS_ROW_ID | typeof STOPS_ROW_ID) => {
    if (id !== KEYS_ROW_ID && id !== STOPS_ROW_ID) {
      onSelect(id);
      return;
    }
    onClose();
    (id === KEYS_ROW_ID ? shortcutSheet : stopsPanel).getState().set(true);
  };
  return <PhoneTableMenu {...props} onClose={onClose} onSelect={select} />;
}
