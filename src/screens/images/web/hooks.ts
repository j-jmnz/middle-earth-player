// What the web app's screens read of the picture queue (docs/architecture.md, Web app): each hook subscribes to the narrow thing it shows, and its snapshot is a number or a string, so a render
// never reads module state itself (code-standards.md, Rendering the table and screens).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";

import { NO_PUBLISHERS } from "../../data/fan-made";
import { useWords } from "../../../ui/words";
import { scenarioPictureCodes } from "./codes";
import { campaignKeys, countHeld, entryKeys, everythingKeys, fanMadeOf, hasPicture, sizeOfKeys, type FanMade } from "./controller";
import { heldKeys, isOnline, subscribeVersion } from "./here";
import { campaignGroup, offlineBriefingLine, setupWords, statusWords, type Progress } from "../storage/plan";
import { keepOf } from "../storage/rows";
import { publishersOn, whichNow } from "./session";
import { picturesStore, type Entry, type PicturePrefs, type Which } from "./state";

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeVersion, isOnline, () => true);
}

export function usePicturePrefs(): PicturePrefs {
  return useStore(picturesStore, (state) => state.prefs);
}

export function useBusyNow(): boolean {
  return useStore(picturesStore, (state) => state.busy);
}

export function useNoRoomNow(): boolean {
  return useStore(picturesStore, (state) => state.noRoom !== null);
}

const NONE: string[] = [];
const NO_FAN_MADE: FanMade = { ids: [], bytes: 0, origins: {} };

function progressFrom(total: number, held: number): Progress {
  return { total, held, percent: total === 0 ? 100 : Math.floor((held * 100) / total) };
}

// Runs `work` when the page is idle (or soon after, where there is no idle callback) and returns the way to cancel it.
function whenIdle(work: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(work, { timeout: 1500 });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(work, 50);
  return () => clearTimeout(handle);
}

export type GroupStatus = { progress: Progress; running: boolean; words: string; setup: string; online: boolean; entry: Entry | undefined };

/** A campaign's status where the player is: the share of its pictures on the device, whether its download is running, and the words for it. */
export function useCampaignStatus(campaignId: string): GroupStatus {
  const prefs = usePicturePrefs();
  const w = useWords();
  const busy = useStore(picturesStore, (state) => state.busy);
  const noRoom = useStore(picturesStore, (state) => state.noRoom !== null);
  // The campaign's keys are worked out when the page is idle: a hub of tiles must not wait on the campaign data (docs/architecture.md, Performance).
  const [keys, setKeys] = useState<readonly string[]>([]);
  // What the queue asked for: the scenarios of a briefing or of the chosen campaign, or the whole of it.
  const [asked, setAsked] = useState<readonly string[]>([]);
  const loaded = useStore(picturesStore, (state) => state.loaded);
  const entry = prefs.entries.find((each) => each.id === campaignGroup(campaignId));
  useEffect(
    () =>
      loaded
        ? whenIdle(() => {
            setKeys(campaignKeys(campaignId));
            setAsked(entry?.scenarios ? entryKeys(entry) : []);
          })
        : undefined,
    [campaignId, loaded, entry],
  );
  const read = useCallback(() => countHeld(keys), [keys]);
  const held = useSyncExternalStore(subscribeVersion, read, () => 0);
  const readAsked = useCallback(() => countHeld(asked), [asked]);
  const heldAsked = useSyncExternalStore(subscribeVersion, readAsked, () => 0);
  const online = useOnline();
  const progress = progressFrom(keys.length, held);
  const running = busy && held < keys.length && (prefs.mode === "everything" || entry?.on === true);
  const keep = keepOf(campaignGroup(campaignId), prefs.entries);
  const askedReady = asked.length > 0 && heldAsked === asked.length;
  return { progress, running, words: statusWords(progress, running, noRoom, keep, w), setup: setupWords(progress, askedReady, running, online, keep, w), online, entry };
}

export type Everything = { progress: Progress; bytes: number; listed: boolean };

/** Progress of everything: every picture, booklet and music loop, and what all of it weighs. */
export function useEverything(): Everything {
  const listed = useStore(picturesStore, (state) => state.listed);
  // The file list decides what everything holds: the keys are the same array until it loads.
  const keys = useSyncExternalStore(picturesStore.subscribe, everythingKeys, () => NONE);
  const read = useCallback(() => countHeld(keys), [keys]);
  const held = useSyncExternalStore(subscribeVersion, read, () => 0);
  const bytes = useMemo(() => sizeOfKeys(keys), [keys]);
  return { progress: progressFrom(keys.length, held), bytes, listed };
}

/** The briefing's line when the page is offline: how many of the scenario's cards will be drawn as text. Empty online, and when every picture is here. */
export function useOfflineLine(scenarioId: string | null): string {
  const read = useCallback(() => (scenarioId && !isOnline() ? offlineBriefingLine(scenarioPictureCodes(scenarioId), hasPicture, heldKeys()) : ""), [scenarioId]);
  return useSyncExternalStore(subscribeVersion, read, () => "");
}

/** The fan-made publishers the build lists pictures of and what their pictures weigh; `none` while it lists none (the screens then show no new control). The same object until the file list changes. */
export function useFanMade(): FanMade {
  return useSyncExternalStore(picturesStore.subscribe, fanMadeOf, () => NO_FAN_MADE);
}

/** The fan-made publishers whose sets count as on (session.ts, `publishersOn`). */
export function useFanMadeOn(): ReadonlySet<string> {
  return useSyncExternalStore(picturesStore.subscribe, publishersOn, () => NO_PUBLISHERS);
}

/** Which pictures the page, the sheet and the sizes follow: Official while the build lists no fan-made picture (session.ts, `whichNow`). */
export function useWhich(): Which {
  return useSyncExternalStore(picturesStore.subscribe, whichNow, () => "official");
}
