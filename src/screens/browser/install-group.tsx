// The install part of the Saves page of Settings in the web app (docs/design-system.md, Install steps): where the iOS steps come back after Not now, and the browser's own Install button where
// it offered one (Chrome, Edge). It draws nothing in a browser with neither: Firefox, or the app already installed.
import { View } from "react-native";

import { SettingChoice } from "../../play/chrome/setting-row";
import { TextButton } from "../kit/chrome";
import { useAndroidNeeded, useInstallPrompt, useStepsNeeded, useStepsSafari } from "./hooks";
import { installNow } from "./install-store";
import { webPrefsStore } from "./prefs";
import { useWords } from "../../ui/words";
import { installRowSteps, installRowTitle } from "./words";

const showSteps = () => webPrefsStore.getState().update({ installNotNow: false });

export function InstallGroup() {
  const w = useWords();
  const steps = useStepsNeeded();
  const safari = useStepsSafari();
  const prompt = useInstallPrompt();
  const android = useAndroidNeeded();
  if (steps) {
    return (
      <SettingChoice title={w.installRowTitle} detail={installRowSteps(safari, w)} testID="app-settings-install">
        <View className="-mx-3 items-start">
          <TextButton label={w.installShowSteps} tone="accent" testID="app-settings-install-steps" accessibilityHint="Opens the steps to add the app to your Home Screen" onPress={showSteps} />
        </View>
      </SettingChoice>
    );
  }
  if (prompt === null) return null;
  return (
    <SettingChoice title={installRowTitle(android, w)} detail={w.installRowPrompt} testID="app-settings-install">
      <View className="-mx-3 items-start">
        <TextButton label={w.installNow} tone="accent" testID="app-settings-install-now" accessibilityHint="Asks the browser to install the app" onPress={() => void installNow()} />
      </View>
    </SettingChoice>
  );
}
