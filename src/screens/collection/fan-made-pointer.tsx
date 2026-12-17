// The pointer under the Collection's fan-made sets (docs/design-system.md, Fan-made content): while a set is on and none of its publisher's pictures is on the device, one accent button names the size and opens
// Settings, Storage, where Download is. Only in a build that downloads fan-made pictures itself (images/fan-made/available.ts); the web app keeps its own flow, so there it draws nothing.
import { View } from "react-native";
import { useStore } from "zustand";

import { FAN_MADE_FILES } from "../images/fan-made/list";
import { offerBytes } from "../images/fan-made/plan";
import type { FanMade } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { downloadPointerLabel } from "../images/fan-made/words";
import { sizeWords } from "../images/storage/plan";
import { TextButton } from "../kit/chrome";
import { collectionStore } from "./store";
import { useWords } from "../../ui/words";

export function FanMadePointer({ onOpen, pad }: { onOpen: () => void; pad?: { paddingHorizontal: number } | undefined }) {
  if (!fanMadeQueue) return null;
  return <Pointer queue={fanMadeQueue} onOpen={onOpen} pad={pad} />;
}

function Pointer({ queue, onOpen, pad }: { queue: FanMade; onOpen: () => void; pad?: { paddingHorizontal: number } | undefined }) {
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const w = useWords();
  const on = useStore(collectionStore, (state) => state.publishersOn);
  const bytes = scanned ? offerBytes(FAN_MADE_FILES, on, held) : 0;
  if (bytes === 0) return null;
  const label = downloadPointerLabel(sizeWords(bytes), w);
  return (
    <View className="px-6 pt-2" style={pad}>
      <View className="-ml-3 flex-row">
        <TextButton label={label} tone="accent" testID="collection-download-pictures" accessibilityLabel={w.a11yOpensStorage({ label })} onPress={onOpen} />
      </View>
    </View>
  );
}
