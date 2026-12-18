// A fan-made source's card pictures inside its fold on the Scenarios tab, on the web and the desktop (fan-made-pictures.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the
// web platform only, and it imports the phone's by its own name). The desktop app has the phone's queue, so it draws the phone's row. The web app draws the same row over its own queue
// (images/web): the source's campaigns as one Storage row (images/web/source-pictures.ts) with Download, Pause, Resume and Remove, and the line that says its pictures are not on this device
// (images/fan-made/words.ts, `picturesMissingLine`). Download needs no set on in the Collection; under Which pictures Official it turns the setting to Both (images/web/controller.ts, `startGroup`).
import { useState } from "react";
import { View } from "react-native";

import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { publisherName } from "../data/fan-made";
import { webAppBuild } from "../nav/webapp";
import { picturesMissingLine } from "../images/fan-made/words";
import { campaignGroup } from "../images/storage/plan";
import { keepOf, rowState } from "../images/storage/rows";
import type { Freed } from "../images/storage/words";
import { freedBy, removeGroups, resumeGroup, startGroup, stopGroup } from "../images/web/controller";
import { useBusyNow, useFanMade, usePicturePrefs, useWhich } from "../images/web/hooks";
import { campaignsOf, keepOfAll, sumRows } from "../images/web/source-pictures";
import { useCounted } from "../images/web/storage-hooks";
import { settingTakes } from "../images/web/which";
import { StorageRow } from "../settings/storage-row";
import { picturesPlace, type PicturesPlace } from "./hub-items";
import { FanMadePictures as PhonePictures } from "./fan-made-pictures.tsx";

export function FanMadePictures({ publisher, place }: { publisher: string; place: PicturesPlace }) {
  return webAppBuild() ? <WebPictures publisher={publisher} place={place} /> : <PhonePictures publisher={publisher} place={place} />;
}

function WebPictures({ publisher, place }: { publisher: string; place: PicturesPlace }) {
  const s = useUiScale();
  const w = useWords();
  const fanMade = useFanMade();
  const campaigns = campaignsOf(fanMade.origins, publisher);
  const { rows } = useCounted(campaigns);
  const prefs = usePicturePrefs();
  const busy = useBusyNow();
  const which = useWhich();
  // What the open Remove question says it frees, or null while it is closed.
  const [asking, setAsking] = useState<Freed | null>(null);
  const ids = campaigns.map(campaignGroup);
  const row = sumRows(`source-${publisher}`, rows.filter((each) => campaigns.includes(each.id)));
  const keep = keepOfAll(ids.map((id) => keepOf(id, prefs.entries)));
  // Download everything takes these pictures by itself where the setting lets them through; the row then has no button of its own (rows.ts, `mainAction`).
  const everything = prefs.mode === "everything" && settingTakes(publisher, which);
  const state = rowState(row, { busy, everything, keep });
  const running = state === "downloading";
  // Nothing until the build's list of sizes is read; then over the boxes while pictures are to come, under them once all are here.
  if (row.total === 0 || picturesPlace(row.total - row.held, running) !== place) return null;
  const name = publisherName(publisher);
  return (
    <View testID={`scenarios-pictures-${publisher}`} style={{ paddingTop: (place === "top" ? 8 : 18) * s }}>
      <StorageRow
        row={row}
        name={w.storageKindPictures}
        what={{ kind: "campaign", name }}
        keep={keep}
        busy={busy}
        everything={everything}
        reason={picturesMissingLine(row.held, row.total, running, w)}
        asking={asking}
        onStart={() => ids.forEach(startGroup)}
        onResume={() => ids.forEach(resumeGroup)}
        onStop={() => ids.forEach(stopGroup)}
        onAsk={() => setAsking({ bytes: freedBy(ids), held: row.held > 0 })}
        onConfirm={() => {
          setAsking(null);
          void removeGroups(ids);
        }}
        onKeep={() => setAsking(null)}
      />
    </View>
  );
}
