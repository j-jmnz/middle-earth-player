// The screen a second tab or window of the web app shows in place of opening the database (docs/architecture.md, Web app; docs/plans/pwa-iphone-ipad.md, Phase 2): WebKit gives one
// writer to a file in storage, and two pages would each keep their own copy of the saves. It says what is wrong and what to do with the screen pieces of the other plain screens
// (database-error.canvaskit.tsx), and opens the app by itself when the other page goes: it waits for the lock (snapshot-store.ts) and reloads.
import { useEffect } from "react";
import { View } from "react-native";

import { PrimaryButton } from "../../../ui/buttons";
import { BodyText, Screen, ScreenTitle } from "../../kit/chrome";
import { whenPageFree } from "./snapshot-store";

export const OTHER_TAB_TITLE = "The app is open in another tab";

function reload(): void {
  window.location.reload();
}

export function OtherTab() {
  useEffect(() => whenPageFree(reload), []);
  return (
    <Screen testID="other-tab">
      <View className="pt-6">
        <ScreenTitle>{OTHER_TAB_TITLE}</ScreenTitle>
      </View>
      <BodyText className="mt-6">Only one tab or window can use your games at a time.</BodyText>
      <BodyText tone="muted" className="mt-2">
        Close this one and go back to the other. If you closed the other one, this page opens the app by itself in a moment.
      </BodyText>
      <View className="mt-6 flex-row">
        <PrimaryButton label="Try again" testID="other-tab-retry" onPress={reload} />
      </View>
    </Screen>
  );
}
