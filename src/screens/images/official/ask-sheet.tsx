// The one question of a phone or desktop build that downloads its official pictures (docs/design-system.md, Pictures on this device): a paper sheet on the frame of the web app's pictures question
// (images/web/ask-sheet.tsx). Download now is the primary; Later, the scrim and Back fetch nothing, and Settings, Storage starts the download afterwards. It shows once the stored answer and the folder are
// read, while no answer is stored and the device lacks a picture, and never on the table. A build that bundles every picture has no queue and draws nothing.
import { usePathname } from "expo-router";
import { useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../../ui/text";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { isTableRoute } from "../../update/ribbon-place";
import { countOf } from "../fan-made/plan";
import type { FanMade } from "../fan-made/run";
import { officialAskShows } from "./ask";
import { OFFICIAL } from "./files";
import { answerOfficial, officialPrefs } from "./prefs";
import { OFFICIAL_QUEUE_FILES, downloadOfficial, officialQueue } from "./session";
import { ASK_DOWNLOAD, ASK_LATER, ASK_LATER_NOTE, ASK_TITLE, askSentence } from "./words";

// The sheet's height as a share of the window's (table/stale-sheet.tsx): the body scrolls and the footer stays in view on a short screen.
const SHEET_SHARE = 0.9;

export function OfficialAsk() {
  if (!officialQueue) return null;
  return <Ask queue={officialQueue} />;
}

function Ask({ queue }: { queue: FanMade }) {
  const path = usePathname();
  const { height } = useWindowDimensions();
  const loaded = useStore(officialPrefs, (state) => state.loaded);
  const answered = useStore(officialPrefs, (state) => state.answer !== null);
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const count = countOf(OFFICIAL_QUEUE_FILES, OFFICIAL, held);
  if (!officialAskShows({ loaded, answered, scanned, wanted: count.wanted, onTable: isTableRoute(path) })) return null;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="official-ask-download" label={ASK_DOWNLOAD} surface="paper" onPress={downloadOfficial} />
      <View className="mt-3 items-center">
        <TextButton testID="official-ask-later" label={ASK_LATER} tone="ink" onPress={() => answerOfficial("later")} />
        <Text className="text-center text-label text-inkMuted">{ASK_LATER_NOTE}</Text>
      </View>
    </View>
  );
  return (
    <SheetModal visible onRequestClose={() => answerOfficial("later")} scrimLabel="Choose Later">
      <PaperSheet title={ASK_TITLE} maxHeight={height * SHEET_SHARE} footer={footer}>
        <Text testID="official-ask-sentence" className="text-body text-ink">
          {askSentence(count.totalBytes - count.heldBytes)}
        </Text>
      </PaperSheet>
    </SheetModal>
  );
}
