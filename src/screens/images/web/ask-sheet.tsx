// The one question at the web app's first launch (docs/plans/pwa-iphone-ipad.md, Pictures without a search): how the card pictures come. A paper sheet on the stale sheet's frame
// (docs/design-system.md, Table opens stale): Download as I play is the primary, the other two answers are text buttons, and the scrim answers with the default. It shows once the
// settings are read, never on the table and never while the install steps are open, and Settings (settings/web/pictures-group.tsx) changes the answer.
import { usePathname } from "expo-router";
import { View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../../ui/text";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { SheetModal } from "../../kit/sheet-modal";
import { useStepsPending } from "../../browser/hooks";
import { isTableRoute } from "../../update/ribbon-place";
import { setMode } from "./controller";
import { useEverything } from "./hooks";
import { picturesStore } from "./state";
import { ASK_SENTENCE, ASK_TITLE, MODE_LABEL, modeNote } from "./words";
import { sizeWords } from "./plan";

export function PicturesAsk() {
  const path = usePathname();
  const open = useStore(picturesStore, (state) => state.loaded && !state.prefs.asked);
  const { bytes, listed } = useEverything();
  // The install steps for Safari on iOS in a tab come first (browser/install-sheet.tsx): one sheet at a time, and the question waits until the player has answered them.
  const stepsFirst = useStepsPending();
  if (!open || stepsFirst || isTableRoute(path)) return null;
  const everything = listed && bytes > 0 ? `${MODE_LABEL.everything}, ${sizeWords(bytes)}` : MODE_LABEL.everything;
  const footer = (
    <View className="mt-5">
      <PrimaryButton testID="pictures-ask-play" label={MODE_LABEL.play} surface="paper" onPress={() => setMode("play")} />
      <Text className="mt-1 text-center text-label text-inkMuted">{modeNote("play", null)}</Text>
      <View className="mt-3 items-center">
        <TextButton testID="pictures-ask-everything" label={everything} tone="ink" onPress={() => setMode("everything")} />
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
      </PaperSheet>
    </SheetModal>
  );
}
