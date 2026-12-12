// The one question at the web app's first launch (docs/architecture.md, Web app): how the card pictures come. A paper sheet on the stale sheet's frame
// (docs/design-system.md, Table opens stale): Download as I play is the primary, the other two answers are text buttons, and the scrim answers with the default. It shows once the
// settings are read, after the Android app notice is answered (browser/android-sheet.tsx), never on the table, and never in an iPhone's or iPad's browser tab (the tab's storage does not move to the Home Screen app, so the app asks once it is installed; until then
// the default, Download as I play, applies quietly), and Settings, Storage (settings/web/storage-page.tsx) changes the answer.
import { usePathname } from "expo-router";
import { useWindowDimensions, View } from "react-native";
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
import { modeLabel, modeNote } from "./words";
import { useWords } from "../../../ui/words";

// The sheet's height as a share of the window's (table/stale-sheet.tsx): the body scrolls and the footer stays in view on a short screen.
const SHEET_SHARE = 0.9;

export function PicturesAsk() {
  const path = usePathname();
  const w = useWords();
  const loaded = useStore(picturesStore, (state) => state.loaded);
  const asked = useStore(picturesStore, (state) => state.prefs.asked);
  const { bytes, listed } = useEverything();
  const { height } = useWindowDimensions();
  const listDone = useStore(picturesStore, (state) => state.listDone);
  const fanMade = useFanMade();
  // A browser tab on iOS (browser/install-sheet.tsx) keeps its storage apart from the Home Screen app: the answer would be lost, so it is asked in the installed app, and the default applies here.
  const inTab = useStepsNeeded();
  // The Android app notice (browser/android-sheet.tsx) is answered first: a player who goes to the app is not asked to download pictures here.
  const androidFirst = useAndroidPending();
  if (!picturesAskShows({ loaded, asked, inTab, androidPending: androidFirst, onTable: isTableRoute(path), listDone })) return null;
  const footer = (
    <View className="mt-5">
      <Text testID="pictures-ask-question" className="mb-2 text-center text-body text-ink">
        {w.askQuestion}
      </Text>
      <PrimaryButton testID="pictures-ask-play" label={modeLabel(w).play} surface="paper" onPress={() => setMode("play")} />
      <Text className="mt-1 text-center text-label text-inkMuted">{modeNote("play", null, w)}</Text>
      <View className="mt-3 items-center">
        <TextButton testID="pictures-ask-everything" label={modeLabel(w).everything} tone="ink" onPress={() => setMode("everything")} />
        <Text className="text-center text-label text-inkMuted">{modeNote("everything", listed ? bytes : null, w)}</Text>
      </View>
      <View className="mt-3 items-center">
        <TextButton testID="pictures-ask-ask" label={modeLabel(w).ask} tone="ink" onPress={() => setMode("ask")} />
        <Text className="text-center text-label text-inkMuted">{modeNote("ask", null, w)}</Text>
      </View>
    </View>
  );
  return (
    <SheetModal visible onRequestClose={() => setMode("play")} scrimLabel="Choose Download as I play">
      <PaperSheet title={w.askTitle} maxHeight={height * SHEET_SHARE} footer={footer}>
        <Text testID="pictures-ask-sentence" className="text-body text-ink">
          {w.askSentence}
        </Text>
        {fanMade.ids.length > 0 ? <AskWhich fanMade={fanMade} /> : null}
      </PaperSheet>
    </SheetModal>
  );
}
