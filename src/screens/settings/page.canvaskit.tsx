// A category's page of Settings on the web and the desktop: the phone's page.tsx (metro.config.js serves this file in its place on the web platform only, and it imports
// the phone's by its own name), with these additions: at the foot of Appearance, Full screen in the desktop app (web/full-screen-row.tsx) and the Fit the table
// to the window row (src/ui/web/table-fit.ts, kept in the desktop settings, src/ui/web/key-prefs.ts) on every web client, and a Keyboard section at the foot of Gameplay, unless the web app's main pointer is a finger: Keyboard shortcuts, Key labels and the list of the table's keys (play/chrome/web/shortcut-list.tsx;
// docs/design-system-table.md, Pointer and keys). The phone has no keys to set (web/page-extras.ts says which category gets which). Storage, which the web app's build lists, is its own page (web/storage-page.tsx), and the desktop app's, once its build lists fan-made pictures, is the phone's (fan-made-storage.tsx).
import type { ComponentProps } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { Section } from "../kit/chrome";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { SCREEN_PLATFORM } from "./platform";
import { ShortcutList } from "../../play/chrome/web/shortcut-list";
import { keyPrefs, type KeyPrefs } from "../../ui/web/key-prefs";
import { SettingSwitch } from "../../ui/setting-switch";
import { useUiScale } from "../../ui/ui-scale";
import { webAppBuild } from "../nav/webapp";
import { CategoryPage as PhoneCategoryPage } from "./page.tsx";
import { FULL_SCREEN, FullScreenRow } from "./web/full-screen-row";
import { pageExtra } from "./web/page-extras";
import { StoragePage } from "./web/storage-page";

export const SHORTCUTS_LINE = "Space presses the main button. 1 to 9 press the other buttons. The arrows and Enter play from the hand. Z undoes and ? shows the list. When off, only Escape and Ctrl+Z or Cmd+Z work.";
export const FIT_LINE = "Draws the table larger in a big window and keeps it in one block in the middle. Off draws it across the whole window at the Text and button size.";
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
  // A phone or a tablet has no keys to set (SETTINGS_PLATFORM.computer follows the main pointer in the web app), and has the fit row all the same.
  const extra = pageExtra(props.id, SETTINGS_PLATFORM.computer);
  // The web app's Storage page is its own; the desktop app's (once its build lists fan-made pictures) is the phone's, which only fan-made pictures need.
  if (props.id === "storage") {
    if (!SCREEN_PLATFORM.storage) return null;
    return webAppBuild() ? <StoragePage /> : <PhoneCategoryPage {...props} />;
  }
  if (extra === null) return <PhoneCategoryPage {...props} />;
  return (
    <View>
      <PhoneCategoryPage {...props} />
      {extra === "fit" && FULL_SCREEN ? <FullScreenRow /> : null}
      {extra === "fit" ? <FitRow /> : <KeyboardSection />}
    </View>
  );
}
