// What the web app's screens read of the picture queue (docs/architecture.md, Web app): each hook subscribes to the narrow thing it shows, and its snapshot is a number or a string, so a render
// never reads module state itself (code-standards.md, Rendering the table and screens).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";

import { scenarioPictureCodes } from "./codes";
import { campaignKeys, countHeld, entryKeys, everythingKeys, hasPicture, heldBytes, sizeOfKeys } from "./controller";
import { heldKeys, isOnline, subscribeVersion } from "./here";
import { offlineBriefingLine, setupWords, statusWords, type Progress } from "./plan";
import { picturesStore, type Entry, type PicturePrefs } from "./state";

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
  const busy = useStore(picturesStore, (state) => state.busy);
  const noRoom = useStore(picturesStore, (state) => state.noRoom !== null);
  // The campaign's keys are worked out when the page is idle: a hub of tiles must not wait on the campaign data (docs/architecture.md, Performance).
  const [keys, setKeys] = useState<readonly string[]>([]);
  // What the queue asked for: the scenarios of a briefing or of the chosen campaign, or the whole of it.
  const [asked, setAsked] = useState<readonly string[]>([]);
  const loaded = useStore(picturesStore, (state) => state.loaded);
  const entry = prefs.entries.find((each) => each.id === `campaign:${campaignId}`);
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
  const keep = entry === undefined ? "none" : entry.on ? "kept" : "stopped";
  const askedReady = asked.length > 0 && heldAsked === asked.length;
  return { progress, running, words: statusWords(progress, running, noRoom, keep), setup: setupWords(progress, askedReady, running, online, keep), online, entry };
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

export type StorageRow = { id: string; held: number; total: number; bytes: number };

// One string for the rows: a snapshot a store can compare, read back by `parseRows`.
function rowsSignature(campaigns: readonly string[], entries: readonly Entry[]): string {
  const lines: string[] = [];
  const row = (id: string, keys: readonly string[]) => {
    const mine = keys.filter((key) => countHeld([key]) === 1);
    lines.push(`${id}\t${mine.length}\t${keys.length}\t${sizeOfKeys(mine)}`);
  };
  for (const id of campaigns) {
    // Every campaign is a row, one nothing of was asked for too (the page says "Not downloaded yet." and offers Download).
    row(id, campaignKeys(id));
  }
  const decks = entries.filter((entry) => entry.id.startsWith("deck:"));
  if (decks.length > 0) row("decks", [...new Set(decks.flatMap(entryKeys))]);
  lines.push(`all\t0\t0\t${heldBytes()}`);
  return lines.join("\n");
}

export function parseRows(signature: string): { rows: StorageRow[]; decks: StorageRow | null; all: number } {
  const parsed = signature.split("\n").map((line) => {
    const [id = "", held = "0", total = "0", bytes = "0"] = line.split("\t");
    return { id, held: Number(held), total: Number(total), bytes: Number(bytes) };
  });
  return { rows: parsed.filter((row) => row.id !== "decks" && row.id !== "all"), decks: parsed.find((row) => row.id === "decks") ?? null, all: parsed.find((row) => row.id === "all")?.bytes ?? 0 };
}

/** The rows of the Pictures page: every campaign, the decks when a deck is kept, and the whole cache. */
export function useStorageRows(campaigns: readonly string[]): { rows: StorageRow[]; decks: StorageRow | null; all: number } {
  const prefs = usePicturePrefs();
  const read = useCallback(() => rowsSignature(campaigns, prefs.entries), [campaigns, prefs.entries]);
  const signature = useSyncExternalStore(subscribeVersion, read, () => "all\t0\t0\t0");
  return useMemo(() => parseRows(signature), [signature]);
}

/** The briefing's line when the page is offline: how many of the scenario's cards will be drawn as text. Empty online, and when every picture is here. */
export function useOfflineLine(scenarioId: string | null): string {
  const read = useCallback(() => (scenarioId && !isOnline() ? offlineBriefingLine(scenarioPictureCodes(scenarioId), hasPicture, heldKeys()) : ""), [scenarioId]);
  return useSyncExternalStore(subscribeVersion, read, () => "");
}
