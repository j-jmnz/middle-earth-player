// The card pictures of a fan-made publisher inside its fold on the Scenarios tab (docs/design-system.md, Fan-made content): the Storage page's row for that publisher, so a player downloads, pauses, resumes or
// removes them without leaving the list, and with no set on in the Collection. While some are not on the device, a line under it says so (words.ts, `picturesMissingLine`). The list has a place for it over the source's boxes and one under them (hub-items.ts): the row draws at the top while pictures
// are still to come or a download runs, and at the bottom once the device holds them all. Only in a build that downloads fan-made pictures itself (images/fan-made/available.ts), once the launch scan has read the folder;
// the web app draws its own row (fan-made-pictures.canvaskit.tsx).
import { View } from "react-native";
import { useStore } from "zustand";

import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { FAN_MADE_FILES } from "../images/fan-made/list";
import { countOf } from "../images/fan-made/plan";
import { IDLE, type FanMade } from "../images/fan-made/run";
import { fanMadeQueue } from "../images/fan-made/session";
import { picturesMissingLine } from "../images/fan-made/words";
import { picturesPlace, type PicturesPlace } from "./hub-items";
import { FanMadePublisherRow } from "../settings/fan-made-publisher-row";

export function FanMadePictures({ publisher, place }: { publisher: string; place: PicturesPlace }) {
  if (!fanMadeQueue || !FAN_MADE_FILES.some((file) => file.publisher === publisher)) return null;
  return <Pictures queue={fanMadeQueue} publisher={publisher} place={place} />;
}

function Pictures({ queue, publisher, place }: { queue: FanMade; publisher: string; place: PicturesPlace }) {
  const s = useUiScale();
  const w = useWords();
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const running = useStore(queue.store, (state) => (state.runs[publisher] ?? IDLE).running);
  const count = countOf(FAN_MADE_FILES, publisher, held);
  if (!scanned || picturesPlace(count.wanted, running) !== place) return null;
  return (
    <View testID={`scenarios-pictures-${publisher}`} style={{ paddingTop: (place === "top" ? 8 : 18) * s }}>
      <FanMadePublisherRow queue={queue} publisher={publisher} name={w.storageKindPictures} reason={picturesMissingLine(count.held, count.total, running, w)} />
    </View>
  );
}
