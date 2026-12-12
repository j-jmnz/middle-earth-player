// The one question of a phone or desktop build that downloads its official pictures (docs/design-system.md, Pictures on this device): a paper sheet on the frame of the web app's pictures question
// (images/web/ask-sheet.tsx). Download now is the primary; Later, the scrim and Back fetch nothing, and Settings, Storage starts the download afterwards. It shows once the stored answer and the folder are
// read, while no answer is stored and the device lacks a picture, and never on the table. The scrim and Back close it with no answer, so the next launch asks again. After Download now it stays and shows
// the run (the share here, or the line a stopped download leaves) until the player closes it; the download goes on without it. A build that bundles every picture has no queue and draws nothing.
import { usePathname } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../../ui/text";
import { PaperSheet, PrimaryButton, ProgressBar, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { isTableRoute } from "../../update/ribbon-place";
import { countOf } from "../fan-made/plan";
import { IDLE, type FanMade } from "../fan-made/run";
import { officialAskShows } from "./ask";
import { OFFICIAL } from "./files";
import { answerOfficial, officialPrefs } from "./prefs";
import { OFFICIAL_QUEUE_FILES, downloadOfficial, officialQueue } from "./session";
import { useWords } from "../../../ui/words";
import { askSentence, failureLine, runLine } from "./words";

// The sheet's height as a share of the window's (table/stale-sheet.tsx): the body scrolls and the footer stays in view on a short screen.
const SHEET_SHARE = 0.9;

export function OfficialAsk() {
  if (!officialQueue) return null;
  return <Ask queue={officialQueue} />;
}

function Ask({ queue }: { queue: FanMade }) {
  const path = usePathname();
  const w = useWords();
  const { height } = useWindowDimensions();
  const loaded = useStore(officialPrefs, (state) => state.loaded);
  const answered = useStore(officialPrefs, (state) => state.answer !== null);
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const failure = useStore(queue.store, (state) => (state.runs[OFFICIAL] ?? IDLE).failure);
  // Download now was tapped on this sheet, so it shows the run; and the player closed it, for this launch.
  const [started, setStarted] = useState(false);
  const [closed, setClosed] = useState(false);
  const count = countOf(OFFICIAL_QUEUE_FILES, OFFICIAL, held);
  const onTable = isTableRoute(path);
  const asks = officialAskShows({ loaded, answered, scanned, wanted: count.wanted, onTable });
  if (closed || onTable || (!started && !asks)) return null;
  const close = () => setClosed(true);
  if (started) {
    const done = count.wanted === 0;
    const stopped = failure !== null && !done;
    // A picture the site lacks leaves nothing to try again: the rest is here.
    const retry = stopped && failure !== "missing";
    const footer = (
      <View className="mt-5">
        <PrimaryButton testID="official-run-continue" label={retry ? w.officialRunRetry : w.officialRunContinue} surface="paper" onPress={retry ? downloadOfficial : close} />
        {retry ? (
          <View className="mt-3 items-center">
            <TextButton testID="official-run-close" label={w.officialRunClose} tone="ink" onPress={close} />
          </View>
        ) : null}
      </View>
    );
    return (
      <SheetModal visible onRequestClose={close} scrimLabel={w.officialRunClose}>
        <PaperSheet title={w.officialAskTitle} maxHeight={height * SHEET_SHARE} footer={footer}>
          <View style={{ gap: 8 }}>
            <Text testID="official-run-line" className="text-body text-ink" accessibilityLiveRegion="polite">
              {runLine(count.heldBytes, count.totalBytes, done, retry, w)}
            </Text>
            <ProgressBar value={count.heldBytes} max={count.totalBytes} tone={retry ? "danger" : "accent"} />
            {stopped ? (
              // In ink: the danger tone does not hold its contrast on paper, and the line above and the bar say it stopped.
              <Text testID="official-run-failure" className="text-body text-ink">
                {failureLine(failure, w)}
              </Text>
            ) : done ? null : (
              <Text className="text-label text-inkMuted">{w.officialRunNote}</Text>
            )}
          </View>
        </PaperSheet>
      </SheetModal>
    );
  }
  const footer = (
    <View className="mt-5">
      <PrimaryButton
        testID="official-ask-download"
        label={w.officialAskDownload}
        surface="paper"
        onPress={() => {
          setStarted(true);
          downloadOfficial();
        }}
      />
      <View className="mt-3 items-center">
        <TextButton testID="official-ask-later" label={w.officialAskLater} tone="ink" accessibilityHint={w.officialAskLaterNote} onPress={() => answerOfficial("later")} />
        <Text className="text-center text-label text-inkMuted">{w.officialAskLaterNote}</Text>
      </View>
    </View>
  );
  return (
    <SheetModal visible onRequestClose={close} scrimLabel={w.officialAskClose}>
      <PaperSheet title={w.officialAskTitle} maxHeight={height * SHEET_SHARE} footer={footer}>
        <Text testID="official-ask-sentence" className="text-body text-ink">
          {askSentence(count.totalBytes - count.heldBytes, w)}
        </Text>
      </PaperSheet>
    </SheetModal>
  );
}
