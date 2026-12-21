// A category's page of Settings on the web and the desktop: the phone's page.tsx (metro.config.js serves this file in its place on the web platform only, and it imports
// the phone's by its own name), with these additions: at the foot of Appearance, Full screen in the desktop app (web/full-screen-row.tsx) and the Fit the table
// to the window row (src/ui/web/table-fit.ts, kept in the desktop settings, src/ui/web/key-prefs.ts) on every web client, and a Keyboard section at the foot of Gameplay, unless the web app's main pointer is a finger: Keyboard shortcuts, Key labels and the list of the table's keys (play/chrome/web/shortcut-list.tsx;
// docs/design-system-table.md, Pointer and keys). The phone has no keys to set (web/page-extras.ts says which category gets which). Storage, which the web app's build lists, is its own page (web/storage-page.tsx), and the desktop app's, once its build lists fan-made pictures, is the phone's (fan-made-storage.tsx).
import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { AskInPlace } from "../kit/ask-in-place";
import { Section } from "../kit/chrome";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { SCREEN_PLATFORM } from "./platform";
import { PadList } from "../../play/chrome/web/pad-list";
import { ShortcutList } from "../../play/chrome/web/shortcut-list";
import { tableSettings } from "../../ui/table-settings";
import { padActive } from "../../ui/web/gamepad/pad-store";
import { handheld } from "../../ui/web/handheld";
import { keyPrefs, type KeyPrefs } from "../../ui/web/key-prefs";
import { SettingSwitch } from "../../ui/setting-switch";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { webAppBuild } from "../nav/webapp";
import { CategoryPage as PhoneCategoryPage } from "./page.tsx";
import { FULL_SCREEN, FullScreenRow } from "./web/full-screen-row";
import { pageExtra } from "./web/page-extras";
import { StoragePage } from "./web/storage-page";

// A change from a row: the store's own update, read when the row is pressed, not during the render.
const setKeyPrefs = (change: Partial<KeyPrefs>) => keyPrefs.getState().update(change);

const setHaptics = (haptics: boolean) => tableSettings.getState().update({ haptics });

function KeyboardSection() {
  const s = useUiScale();
  const w = useWords();
  const prefs = useStore(keyPrefs, (state) => state.prefs);
  return (
    <View testID="app-settings-keyboard" style={{ gap: 4 * s, marginTop: 16 * s }}>
      <Section title={w.keyboardTitle} />
      <SettingSwitch roomy label={w.shortcutsTitle} detail={w.shortcutsLine} value={prefs.shortcuts} onChange={(shortcuts) => setKeyPrefs({ shortcuts })} testID="app-settings-shortcuts" />
      <SettingSwitch roomy label={w.keyLabelsTitle} detail={w.keyLabelsLine} dim={!prefs.shortcuts} value={prefs.hints} onChange={(hints) => setKeyPrefs({ hints })} testID="app-settings-key-labels" />
      <View style={{ marginTop: 8 * s }}>
        <ShortcutList testID="app-settings-shortcut-list" />
      </View>
    </View>
  );
}

// The gamepad's rows (src/ui/web/gamepad): Vibration is the phone's setting, which only a gamepad has on a computer.
function PadSection() {
  const s = useUiScale();
  const w = useWords();
  const pad = useStore(keyPrefs, (state) => state.prefs.pad);
  const swap = useStore(keyPrefs, (state) => state.prefs.padSwap);
  const haptics = useStore(tableSettings, (state) => state.settings.haptics);
  // The pad that turns itself off cannot turn itself on again, so it is asked first.
  const [asking, setAsking] = useState(false);
  const turn = (next: boolean) => {
    if (!next && padActive()) setAsking(true);
    else setKeyPrefs({ pad: next });
  };
  return (
    <View testID="app-settings-pad" style={{ gap: 4 * s, marginTop: 16 * s }}>
      <Section title={w.padTitle} />
      <SettingSwitch roomy label={w.padTitle} detail={w.padLine} value={pad} onChange={turn} testID="app-settings-pad-on" />
      {asking ? (
        <AskInPlace
          testID="app-settings-pad-ask"
          sentence={w.padOffAsk}
          confirm={{ label: w.padOffConfirm, testID: "app-settings-pad-ask-off", accessibilityLabel: w.padOffConfirm, onPress: () => { setAsking(false); setKeyPrefs({ pad: false }); } }}
          keep={{ testID: "app-settings-pad-ask-keep", accessibilityLabel: w.histKeep, onPress: () => setAsking(false) }}
        />
      ) : null}
      <SettingSwitch roomy label={w.padSwapTitle} detail={w.padSwapLine} dim={!pad} value={swap} onChange={(padSwap) => setKeyPrefs({ padSwap })} testID="app-settings-pad-swap" />
      <SettingSwitch roomy label={w.setTitleHaptics} detail={w.padRumbleLine} dim={!pad} value={haptics} onChange={setHaptics} testID="app-settings-pad-rumble" />
      <View style={{ marginTop: 8 * s }}>
        <PadList testID="app-settings-pad-list" />
      </View>
    </View>
  );
}

// The section of what the player holds comes first: the gamepad's on a handheld PC and while a pad is in use. Read once, so the page does not turn over under a mouse that moves.
function ControlsSections() {
  const [padFirst] = useState(() => padActive() || handheld() !== "none");
  return (
    <>
      {padFirst ? <PadSection /> : null}
      <KeyboardSection />
      {padFirst ? null : <PadSection />}
    </>
  );
}

function FitRow() {
  const s = useUiScale();
  const w = useWords();
  const fit = useStore(keyPrefs, (state) => state.prefs.fit);
  return (
    <View style={{ marginTop: 8 * s }}>
      <SettingSwitch roomy label={w.fitTitle} detail={w.fitLine} value={fit} onChange={(next) => setKeyPrefs({ fit: next })} testID="app-settings-fit-table" />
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
      {extra === "fit" ? <FitRow /> : null}
      {extra === "keyboard" ? <ControlsSections /> : null}
    </View>
  );
}
