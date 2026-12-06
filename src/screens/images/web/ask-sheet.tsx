// The one question at the web app's first launch (docs/architecture.md, Web app): how the card pictures come. A paper sheet on the stale sheet's frame
// (docs/design-system.md, Table opens stale): Download as I play is the primary, the other two answers are text buttons, and the scrim answers with the default. It shows once the
// settings are read, after the Android app notice is answered (browser/android-sheet.tsx), never on the table, and never in an iPhone's or iPad's browser tab (the tab's storage does not move to the Home Screen app, so the app asks once it is installed; until then
// the default, Download as I play, applies quietly), and Settings, Storage (settings/web/storage-page.tsx) changes the answer.
import { usePathname } from "expo-router";
import { View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../../ui/text";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { useAndroidPending, useStepsNeeded } from "../../browser/hooks";
import { isTableRoute } from "../../update/ribbon-place";
import { picturesAskShows } from "./ask-wait";
import { setMode } from "./controller";
import { AskWhich } from "./ask-which";
import { useEverything, useFanMade } from "./hooks";
import { picturesStore } from "./state";
import { ASK_SENTENCE, ASK_TITLE, MODE_LABEL, modeNote } from "./words";

export function PicturesAsk() {
  const path = usePathname();
  const loaded = useStore(picturesStore, (state) => state.loaded);
  const asked = useStore(picturesStore, (state) => state.prefs.asked);
  const { bytes, listed } = useEverything();
  const fanMade = useFanMade();
  // A browser tab on iOS (browser/install-sheet.tsx) keeps its storage apart from the Home Screen app: the answer would be lost, so it is asked in the installed app, and the default applies here.
  const inTab = useStepsNeeded();
  // The Android app notice (browser/android-sheet.tsx) is answered first: a player who goes to the app is not asked to download pictures here.
  const androidFirst = useAndroidPending();
  if (!picturesAskShows({ loaded, asked, inTab, androidPending: androidFirst, onTable: isTableRoute(path) })) return null;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="pictures-ask-play" label={MODE_LABEL.play} surface="paper" onPress={() => setMode("play")} />
      <Text className="mt-1 text-center text-label text-inkMuted">{modeNote("play", null)}</Text>
      <View className="mt-3 items-center">
        <TextButton testID="pictures-ask-everything" label={MODE_LABEL.everything} tone="ink" onPress={() => setMode("everything")} />
        <Text className="text-center text-label text-inkMuted">{modeNote("everything", listed ? bytes : null)}</Text>
      </View>
      <View className="mt-3 items-center">
        <TextButton testID="pictures-ask-ask" label={MODE_LABEL.ask} tone="ink" onPress={() => setMode("ask")} />
        <Text className="text-center text-label text-inkMuted">{modeNote("ask", null)}</Text>
      </View>
    </View>
  );
  return (
    <SheetModal visible onRequestClose={() => setMode("play")} scrimLabel="Choose Download as I play">
      <PaperSheet title={ASK_TITLE} footer={footer}>
        <Text testID="pictures-ask-sentence" className="text-body text-ink">
          {ASK_SENTENCE}
        </Text>
        {fanMade.ids.length > 0 ? <AskWhich fanMade={fanMade} /> : null}
      </PaperSheet>
    </SheetModal>
  );
}
