// Where the Android notice sends the player (docs/architecture.md, Web app, Browsers): the same address the README's Download for Android button uses, the latest release's `.apk`, so one tap
// starts the download and the app's own install steps (guide/install.md, Android) follow it. Web only: the phone never imports this file, and settings/links.ts (shared with the phone) is unchanged.
import { Linking } from "react-native";

import { ANDROID_APP_URL } from "./android-url";

/** Opens the download. With no browser or no network a tap does nothing, as for the other links. */
export function openAndroidApp(): void {
  Linking.openURL(ANDROID_APP_URL).catch(() => undefined);
}
