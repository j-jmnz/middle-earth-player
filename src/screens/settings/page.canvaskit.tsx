// A category's page of Settings on the web and the desktop: the phone's page.tsx (metro.config.js serves this file in its place on the web platform only, and it imports
// the phone's by its own name), with a Keyboard section at the foot of Playing and the Fit the table row at the foot of Look (src/ui/web/table-fit.ts): Keyboard shortcuts, Key labels and the list of the table's keys (src/ui/web/key-prefs.ts,
// play/chrome/web/shortcut-list.tsx; docs/design-system-table.md, Pointer and keys), unless the web app's main pointer is a finger. The phone has no keys to set.
import type { ComponentProps } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { Section } from "../kit/chrome";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { ShortcutList } from "../../play/chrome/web/shortcut-list";
import { keyPrefs, type KeyPrefs } from "../../ui/web/key-prefs";
import { SettingSwitch } from "../../ui/setting-switch";
import { useUiScale } from "../../ui/ui-scale";
import { CategoryPage as PhoneCategoryPage } from "./page.tsx";

export const SHORTCUTS_LINE = "Space presses the main button. 1 to 9 press the other buttons. The arrows and Enter play from the hand. Z undoes and ? shows the list. When off, only Escape and Ctrl+Z or Cmd+Z work.";
export const FIT_LINE = "Draws the table larger in a big window and keeps it in one block in the middle. Off draws it at the size of a 1280 by 720 window.";
export const KEY_LABELS_LINE = "Shows each dock button's key on the button.";

// A change from a row: the store's own update, read when the row is pressed, not during the render.
const setKeyPrefs = (change: Partial<KeyPrefs>) => keyPrefs.getState().update(change);

function KeyboardSection() {
  const s = useUiScale();
  const prefs = useStore(keyPrefs, (state) => state.prefs);
  return (
    <View testID="app-settings-keyboard" style={{ gap: 4 * s, marginTop: 16 * s }}>
      <Section title="Keyboard" />
      <SettingSwitch roomy label="Keyboard shortcuts" detail={SHORTCUTS_LINE} value={prefs.shortcuts} onChange={(shortcuts) => setKeyPrefs({ shortcuts })} testID="app-settings-shortcuts" />
      <SettingSwitch roomy label="Key labels" detail={KEY_LABELS_LINE} dim={!prefs.shortcuts} value={prefs.hints} onChange={(hints) => setKeyPrefs({ hints })} testID="app-settings-key-labels" />
      <View style={{ marginTop: 8 * s }}>
        <ShortcutList testID="app-settings-shortcut-list" />
      </View>
    </View>
  );
}

function FitRow() {
  const s = useUiScale();
  const fit = useStore(keyPrefs, (state) => state.prefs.fit);
  return (
    <View style={{ marginTop: 8 * s }}>
      <SettingSwitch roomy label="Fit the table to the window" detail={FIT_LINE} value={fit} onChange={(next) => setKeyPrefs({ fit: next })} testID="app-settings-fit-table" />
    </View>
  );
}

export function CategoryPage(props: ComponentProps<typeof PhoneCategoryPage>) {
  // A phone or a tablet has no keys to set (SETTINGS_PLATFORM.computer follows the main pointer in the web app).
  if (!SETTINGS_PLATFORM.computer || (props.id !== "playing" && props.id !== "look")) return <PhoneCategoryPage {...props} />;
  if (props.id === "look") {
    return (
      <View>
        <PhoneCategoryPage {...props} />
        <FitRow />
      </View>
    );
  }
  return (
    <View>
      <PhoneCategoryPage {...props} />
      <KeyboardSection />
    </View>
  );
}
