// A category's page of Settings on the web and the desktop: the phone's page.tsx (metro.config.js serves this file in its place on the web platform only, and it imports
// the phone's by its own name), with these additions: at the foot of Look, Full screen in the desktop app (the window's own state, src/ui/web/full-screen.ts) and the Fit the table
// to the window row (src/ui/web/table-fit.ts, kept in the desktop settings, src/ui/web/key-prefs.ts) on every web client, and a Keyboard section at the foot of Playing, unless the web app's main pointer is a finger: Keyboard shortcuts, Key labels and the list of the table's keys (play/chrome/web/shortcut-list.tsx;
// docs/design-system-table.md, Pointer and keys). The phone has no keys to set (web/page-extras.ts says which category gets which).
import { useSyncExternalStore, type ComponentProps } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { Section } from "../kit/chrome";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { ShortcutList } from "../../play/chrome/web/shortcut-list";
import { fullScreenOffered, isFullScreen, setFullScreen, subscribeFullScreen } from "../../ui/web/full-screen";
import { keyPrefs, type KeyPrefs } from "../../ui/web/key-prefs";
import { SettingSwitch } from "../../ui/setting-switch";
import { useUiScale } from "../../ui/ui-scale";
import { CategoryPage as PhoneCategoryPage } from "./page.tsx";
import { pageExtra } from "./web/page-extras";

export const SHORTCUTS_LINE = "Space presses the main button. 1 to 9 press the other buttons. The arrows and Enter play from the hand. Z undoes and ? shows the list. When off, only Escape and Ctrl+Z or Cmd+Z work.";
export const FIT_LINE = "Draws the table larger in a big window and keeps it in one block in the middle. Off draws it across the whole window at the Text size.";
export const FULL_SCREEN_LINE = "Fills the whole screen with the app. The menu bar is hidden while it is on.";
export const KEY_LABELS_LINE = "Shows each dock button's key on the button.";

// The desktop shell's preload runs before the page, so whether it offers full screen is known once.
const FULL_SCREEN = fullScreenOffered();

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

// The desktop window's full screen: the switch follows the window, so F11 or the View menu moves it too. It is drawn only in the desktop app (FULL_SCREEN).
function FullScreenRow() {
  const s = useUiScale();
  const on = useSyncExternalStore(subscribeFullScreen, isFullScreen);
  return (
    <View style={{ marginTop: 8 * s }}>
      <SettingSwitch roomy label="Full screen" detail={FULL_SCREEN_LINE} value={on} onChange={setFullScreen} testID="app-settings-full-screen" />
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
  if (extra === null) return <PhoneCategoryPage {...props} />;
  return (
    <View>
      <PhoneCategoryPage {...props} />
      {extra === "fit" && FULL_SCREEN ? <FullScreenRow /> : null}
      {extra === "fit" ? <FitRow /> : <KeyboardSection />}
    </View>
  );
}
