// The card pictures of a fan-made publisher under its panel on the Scenarios tab (docs/design-system.md, Fan-made content): the Storage page's row for that publisher, so a player downloads, pauses, resumes or
// removes them without leaving the list, and with no set on in the Collection. Only in a build that downloads fan-made pictures itself (images/fan-made/available.ts), once the launch scan has read the folder;
// the web app keeps its own Storage flow, so there it draws nothing.
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import type { FanMade } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { PICTURES_ROW_NAME } from "../images/fan-made/words";
import { FanMadePublisherRow } from "../settings/fan-made-publisher-row";

export function FanMadePictures({ publisher }: { publisher: string }) {
  if (!fanMadeQueue || !FAN_MADE_FILES.some((file) => file.publisher === publisher)) return null;
  return <Pictures queue={fanMadeQueue} publisher={publisher} />;
}

function Pictures({ queue, publisher }: { queue: FanMade; publisher: string }) {
  const s = useUiScale();
  const scanned = useStore(queue.store, (state) => state.scanned);
  if (!scanned) return null;
  return (
    <View testID={`scenarios-pictures-${publisher}`} style={{ paddingTop: 4 * s }}>
      <FanMadePublisherRow queue={queue} publisher={publisher} name={PICTURES_ROW_NAME} />
    </View>
  );
}
