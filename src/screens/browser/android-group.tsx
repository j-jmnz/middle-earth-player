// The Android app part of the Saves page of Settings in the web app (docs/design-system.md, Install steps): where the download is found again after Stay in the web app. It draws nothing
// outside Android. Above the install part, so Chrome's own Install on Android stays where it was (install-group.tsx).
import { View } from "react-native";

import { SettingChoice } from "../../play/chrome/setting-row";
import { TextButton } from "../kit/chrome";
import { openAndroidApp } from "./android-app";
import { useAndroidNeeded } from "./hooks";
import { ANDROID_ROW_ACTION, ANDROID_ROW_DETAIL, ANDROID_ROW_TITLE } from "./words";

export function AndroidGroup() {
  if (!useAndroidNeeded()) return null;
  return (
    <SettingChoice title={ANDROID_ROW_TITLE} detail={ANDROID_ROW_DETAIL} testID="app-settings-android">
      <View className="-mx-3 items-start">
        <TextButton label={ANDROID_ROW_ACTION} tone="accent" testID="app-settings-android-get" accessibilityHint="Opens the download of the Android app" onPress={openAndroidApp} />
      </View>
    </SettingChoice>
  );
}
