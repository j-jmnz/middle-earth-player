// The screen a second tab or window of the web app shows in place of opening the database (docs/architecture.md, Web app): WebKit gives one
// writer to a file in storage, and two pages would each keep their own copy of the saves. It says what is wrong and what to do with the screen pieces of the other plain screens
// (database-error.canvaskit.tsx), and opens the app by itself when the other page goes: it waits for the lock (snapshot-store.ts) and reloads.
import { useEffect } from "react";
import { View } from "react-native";

import { PrimaryButton } from "../../../ui/buttons";
import { BodyText, Screen, ScreenTitle } from "../../kit/chrome";
import { useWords } from "../../../ui/words";
import { whenPageFree } from "./snapshot-store";

function reload(): void {
  window.location.reload();
}

export function OtherTab() {
  const w = useWords();
  useEffect(() => whenPageFree(reload), []);
  return (
    <Screen testID="other-tab">
      <View className="pt-6">
        <ScreenTitle>{w.otherTabTitle}</ScreenTitle>
      </View>
      <BodyText className="mt-6">{w.otherTabOnlyOne}</BodyText>
      <BodyText tone="muted" className="mt-2">
        {w.otherTabClose}
      </BodyText>
      <View className="mt-6 flex-row">
        <PrimaryButton label={w.otherTabRetry} testID="other-tab-retry" onPress={reload} />
      </View>
    </Screen>
  );
}
