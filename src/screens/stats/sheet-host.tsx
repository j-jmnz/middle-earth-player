// The first-open statistics sheet (docs/architecture.md, Statistics; docs/design-system.md, Components, NoticeSheet): one NoticeSheet for a signed-out player, a moment after the app opens, never over the first-launch
// pictures question (images/official/ask-sheet.tsx), another sheet or the table. Share my games and Not now are the same weight; the scrim and Back count as Not now, so no answer is asked for twice. The sheet is
// decided once for each launch. With the stats server not live, or in a development build, it draws nothing.
import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";

import { checksFor } from "../../ui/update/offer";
import { NoticeSheet } from "../kit/notice-sheet";
import { openSheets } from "../kit/sheet-count";
import { countOf } from "../images/fan-made/plan";
import { officialAskShows } from "../images/official/ask";
import { OFFICIAL } from "../images/official/files";
import { officialPrefs } from "../images/official/prefs";
import { OFFICIAL_QUEUE_FILES, officialQueue } from "../images/official/session";
import { isTableRoute } from "../update/ribbon-place";
import { APP_VERSION } from "../update/offer";
import { statsLive } from "./host";
import { changeRecord, statsStore } from "./record";
import { sheetKind, type SheetKind } from "./sheet-gate";
import { signInStore } from "./signed-in";
import { SHEET_DELAY_MS } from "./timing";
import { COUNT_PART, GAMES_PART, SHEET_CLOSE, SHEET_LATER, SHEET_SHARE } from "./words";
import type { FanMade } from "../images/fan-made/run";

function Sheet({ picturesAsking }: { picturesAsking: boolean }) {
  const path = usePathname();
  const loaded = useStore(statsStore, (state) => state.loaded);
  const record = useStore(statsStore, (state) => state.record);
  const known = useStore(signInStore, (state) => state.known);
  const signedIn = useStore(signInStore, (state) => state.signedIn);
  const sheets = useStore(openSheets, (state) => state.count);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<SheetKind | null>(null);
  const decided = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SHEET_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  const wanted = sheetKind({ enabled: true, loaded, known, signedIn, record, onTable: isTableRoute(path), otherSheet: sheets > 0 || picturesAsking, ready });
  useEffect(() => {
    if (decided.current || wanted === null) return;
    decided.current = true;
    setOpen(wanted);
  }, [wanted]);
  const answer = (share: boolean) => {
    changeRecord(share ? { shown: true, gamesAnswered: true, reports: true } : { shown: true, gamesAnswered: true });
    setOpen(null);
  };
  return (
    <NoticeSheet
      open={open !== null}
      onClose={() => answer(false)}
      closeLabel={SHEET_CLOSE}
      testID="stats-sheet"
      parts={open === "games" ? [GAMES_PART] : [COUNT_PART, GAMES_PART]}
      answers={[
        { label: SHEET_SHARE, onPress: () => answer(true), testID: "stats-sheet-share", accessibilityHint: "Sends your finished games to the project, with no link to you" },
        { label: SHEET_LATER, onPress: () => answer(false), testID: "stats-sheet-later", accessibilityHint: "Sends none of your games. You can change this in Settings, Statistics" },
      ]}
    />
  );
}

// The pictures question is up, or about to be: the queue says the device lacks a picture and no answer is stored (images/official/ask.ts, the same rule the sheet itself reads).
function WithPictures({ queue }: { queue: FanMade }) {
  const path = usePathname();
  const loaded = useStore(officialPrefs, (state) => state.loaded);
  const answered = useStore(officialPrefs, (state) => state.answer !== null);
  const scanned = useStore(queue.store, (state) => state.scanned);
  const held = useStore(queue.store, (state) => state.held);
  const wanted = countOf(OFFICIAL_QUEUE_FILES, OFFICIAL, held).wanted;
  const asking = !loaded || !scanned || officialAskShows({ loaded, answered, scanned, wanted, onTable: isTableRoute(path) });
  return <Sheet picturesAsking={asking} />;
}

export function StatsAsk() {
  if (!statsLive() || !checksFor(APP_VERSION)) return null;
  return officialQueue ? <WithPictures queue={officialQueue} /> : <Sheet picturesAsking={false} />;
}
