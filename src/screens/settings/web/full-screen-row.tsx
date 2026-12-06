// The desktop window's Full screen switch (src/ui/web/full-screen.ts), at the foot of Settings, Appearance (page.canvaskit.tsx) and in a search's results (home.canvaskit.tsx). It follows
// the window, so F11 or the View menu moves it too, and shows a tap at once. Drawn only in the desktop app (FULL_SCREEN).
import { useSyncExternalStore } from "react";
import { View } from "react-native";

import { fullScreenOffered, isFullScreen, setFullScreen, subscribeFullScreen } from "../../../ui/web/full-screen";
import { SettingSwitch } from "../../../ui/setting-switch";
import { useUiScale } from "../../../ui/ui-scale";

export const FULL_SCREEN_LINE = "Shows the app on the whole screen, with no menu bar. Turn it off here or press F11.";

// The desktop shell's preload runs before the page, so whether it offers full screen is known once.
export const FULL_SCREEN = fullScreenOffered();

export function FullScreenRow() {
  const s = useUiScale();
  const on = useSyncExternalStore(subscribeFullScreen, isFullScreen);
  return (
    <View style={{ marginTop: 8 * s }}>
      <SettingSwitch roomy label="Full screen" detail={FULL_SCREEN_LINE} value={on} onChange={setFullScreen} testID="app-settings-full-screen" />
    </View>
  );
}
