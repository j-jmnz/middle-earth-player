// The Android app part of the Saves page of Settings in the web app (docs/design-system.md, Install steps): where the download is found again after Stay in the web app. It draws nothing
// outside Android. Above the install part, so Chrome's own Install on Android stays where it was (install-group.tsx).
import { View } from "react-native";

import { SettingChoice } from "../../play/chrome/setting-row";
import { TextButton } from "../kit/chrome";
import { openAndroidApp } from "./android-app";
import { useAndroidNeeded } from "./hooks";
import { useWords } from "../../ui/words";
import { androidRowDetail } from "./words";

export function AndroidGroup() {
  const w = useWords();
  if (!useAndroidNeeded()) return null;
  return (
    <SettingChoice title={w.androidTitle} detail={androidRowDetail(w)} testID="app-settings-android">
      <View className="-mx-3 items-start">
        <TextButton label={w.actionDownload} tone="accent" testID="app-settings-android-get" accessibilityHint={w.androidHint} onPress={openAndroidApp} />
      </View>
    </SettingChoice>
  );
}
