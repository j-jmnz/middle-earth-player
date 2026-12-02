// The Android app notice (docs/architecture.md, Web app, Browsers): once, at the first launch on Android in any browser that runs the app, a paper sheet on the stale sheet's frame, like the iOS
// install steps (install-sheet.tsx, docs/design-system.md, Install steps). It says the app from the download plays faster and feels better, and that games here do not move to it by themselves.
// Download the app opens the release's `.apk` (android-app.ts); Stay in the web app, which the scrim answers too, goes on here and the notice does not come back by itself. It comes before the
// pictures question (images/web/ask-sheet.tsx waits for it), so two sheets never show at once, and never on the table. Settings, Saves finds it again (android-group.tsx).
import { usePathname } from "expo-router";
import { View } from "react-native";

import { Text } from "../../ui/text";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { isTableRoute } from "../update/ribbon-place";
import { openAndroidApp } from "./android-app";
import { useAndroidOpen } from "./hooks";
import { webPrefsStore } from "./prefs";
import { ANDROID_GET, ANDROID_SENTENCE, ANDROID_STAY, ANDROID_TITLE, ANDROID_WARNING, INSTALL_MOVE } from "./words";

const stay = () => webPrefsStore.getState().update({ androidNotNow: true });

export function AndroidSheet() {
  const path = usePathname();
  const open = useAndroidOpen();
  if (!open || isTableRoute(path)) return null;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="android-get" label={ANDROID_GET} surface="paper" onPress={openAndroidApp} />
      <View className="mt-3 items-center">
        <TextButton testID="android-stay" label={ANDROID_STAY} tone="ink" onPress={stay} />
      </View>
    </View>
  );
  return (
    <SheetModal visible onRequestClose={stay} scrimLabel={ANDROID_STAY}>
      <PaperSheet title={ANDROID_TITLE} footer={footer}>
        <Text testID="android-sentence" className="text-body text-ink">
          {ANDROID_SENTENCE}
        </Text>
        <Text testID="android-warning" className="mt-4 text-label text-inkMuted">
          {ANDROID_WARNING}
        </Text>
        <Text className="mt-1 text-label text-inkMuted">{INSTALL_MOVE}</Text>
      </PaperSheet>
    </SheetModal>
  );
}
