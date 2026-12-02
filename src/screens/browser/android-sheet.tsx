// The Android app notice (docs/architecture.md, Web app, Browsers): at each launch on Android in any browser that runs the app, until the player answers it, a paper sheet on the stale sheet's frame
// (web-sheet.tsx), like the iOS install steps (install-sheet.tsx, docs/design-system.md, Install steps). It says the app from the download plays faster and feels better, that it comes as a file, and that games
// here do not move to it by themselves. Download the app opens the release's `.apk` (android-app.ts) and the sheet stays, saying the file is on its way, with its quiet button now reading Close; Stay in the
// web app and Close, which the scrim answers too, go on here and the notice does not come back by itself. It comes before the pictures question (images/web/ask-sheet.tsx waits for it), so two sheets never
// show at once, and never on the table. Settings, Saves finds it again (android-group.tsx).
import { View } from "react-native";

import { Text } from "../../ui/text";
import { PrimaryButton, TextButton } from "../kit/chrome";
import { downloadAndroidApp } from "./android-app";
import { useAndroidChrome, useAndroidDownloaded, useAndroidOpen } from "./hooks";
import { answerWith, WebSheet } from "./web-sheet";
import { androidDownloading, ANDROID_CLOSE, ANDROID_FILE, ANDROID_GET, ANDROID_HINT, ANDROID_SENTENCE, ANDROID_STAY, ANDROID_TITLE, ANDROID_NO_GAMES, INSTALL_CONTINUE } from "./words";

const stay = answerWith({ androidNotNow: true });

export function AndroidSheet() {
  const open = useAndroidOpen();
  const downloaded = useAndroidDownloaded();
  const chrome = useAndroidChrome();
  const quiet = downloaded ? ANDROID_CLOSE : ANDROID_STAY;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="android-get" label={ANDROID_GET} surface="paper" accessibilityHint={ANDROID_HINT} onPress={downloadAndroidApp} />
      <View className="mt-3 items-center">
        <TextButton testID="android-stay" label={quiet} tone="ink" onPress={stay} />
      </View>
    </View>
  );
  return (
    <WebSheet open={open} onClose={stay} closeLabel={quiet} title={ANDROID_TITLE} footer={footer}>
      <Text testID="android-sentence" className="text-body text-ink">
        {ANDROID_SENTENCE}
      </Text>
      <Text testID="android-file" className="mt-4 text-label text-inkMuted">
        {ANDROID_FILE}
      </Text>
      <Text testID="android-warning" className="mt-1 text-label text-inkMuted">
        {ANDROID_NO_GAMES}
      </Text>
      <Text className="mt-1 text-label text-inkMuted">{INSTALL_CONTINUE}</Text>
      {downloaded ? (
        <Text testID="android-downloading" className="mt-4 text-label text-inkMuted">
          {androidDownloading(chrome)}
        </Text>
      ) : null}
    </WebSheet>
  );
}
