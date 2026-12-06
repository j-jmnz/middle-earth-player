// What the web app's Storage page reads of the download queue (docs/design-system.md, Pictures on this device): every row's counts and what the device holds by kind, as one string snapshot
// that changes only when a count does (rows.ts), so a landed picture that moves no number renders nothing.
import { useCallback, useMemo, useSyncExternalStore } from "react";

import { campaignKeys, entryKeys, fileKeys, heldOf, sizeOfKeys } from "./controller";
import { heldKeys, subscribeVersion } from "./here";
import { usePicturePrefs } from "./hooks";
import { BOOKLETS_GROUP, campaignGroup, groupKind, groupName, MUSIC_GROUP } from "./plan";
import { DECKS_ROW, decodeCounted, encodeCounted, NOTHING_COUNTED, OFFICIAL_GROUP, type Counted, type RowCount, type Shares } from "./rows";
import { session } from "./session";
import type { Entry } from "./state";

// The size of a list of keys that stays the same array (a whole campaign's, a kind's), worked out once for each file list.
const wholeSizes = new WeakMap<readonly string[], { of: unknown; bytes: number }>();

function sizeOfWhole(keys: readonly string[]): number {
  const kept = wholeSizes.get(keys);
  if (kept?.of === session.files) return kept.bytes;
  const bytes = sizeOfKeys(keys);
  wholeSizes.set(keys, { of: session.files, bytes });
  return bytes;
}

// The keys a kept entry asked for: an entry is never changed (a change makes a new one), so its keys are worked out once for each file list.
const askedKeys = new WeakMap<Entry, { of: unknown; keys: string[] }>();

function keysOfEntry(entry: Entry): string[] {
  const kept = askedKeys.get(entry);
  if (kept?.of === session.files) return kept.keys;
  const whole = groupKind(entry.id) === "campaign" && !entry.scenarios;
  const keys = whole ? campaignKeys(groupName(entry.id)) : entryKeys(entry);
  askedKeys.set(entry, { of: session.files, keys });
  return keys;
}

function count(id: string, keys: readonly string[], asked: readonly string[], whole: boolean): RowCount {
  const mine = heldOf(keys);
  const held = heldKeys();
  let wanted = 0;
  for (const key of asked) if (!held.has(key)) wanted += 1;
  return { id, held: mine.length, total: keys.length, heldBytes: sizeOfKeys(mine), totalBytes: whole ? sizeOfWhole(keys) : sizeOfKeys(keys), wanted };
}

function counted(campaigns: readonly string[], entries: readonly Entry[]): string {
  const rows: RowCount[] = [];
  const asked = (id: string): readonly string[] => {
    const entry = entries.find((each) => each.id === id);
    return entry ? keysOfEntry(entry) : [];
  };
  // Every campaign is a row, one nothing of was asked for too, so Only when I ask has a place to ask.
  for (const id of campaigns) rows.push(count(id, campaignKeys(id), asked(campaignGroup(id)), true));
  const decks = entries.filter((entry) => groupKind(entry.id) === "deck");
  if (decks.length > 0) {
    const keys = [...new Set(decks.flatMap(keysOfEntry))];
    rows.push(count(DECKS_ROW, keys, keys, false));
  }
  // The music and the booklets are rows where the build lists files of their kind.
  for (const id of [MUSIC_GROUP, BOOKLETS_GROUP] as const) if (fileKeys(id).length > 0) rows.push(count(id, fileKeys(id), asked(id), true));
  const shares: Shares = { pictures: 0, music: sizeOfKeys(heldOf(fileKeys(MUSIC_GROUP))), booklets: sizeOfKeys(heldOf(fileKeys(BOOKLETS_GROUP))) };
  shares.pictures = sizeOfKeys([...heldKeys()]) - shares.music - shares.booklets;
  return encodeCounted(rows, shares, groupBytes(campaigns));
}

// What each group of campaigns holds on the device: the files of its campaigns, each counted once, though two campaigns share a card. Nothing while the build lists no fan-made campaign.
function groupBytes(campaigns: readonly string[]): Record<string, number> {
  if (session.files.fanMadeCampaigns.length === 0) return {};
  const keysOf = new Map<string, Set<string>>();
  for (const id of campaigns) {
    const group = session.files.campaignOrigin(id) ?? OFFICIAL_GROUP;
    const keys = keysOf.get(group) ?? new Set<string>();
    for (const key of heldOf(campaignKeys(id))) keys.add(key);
    keysOf.set(group, keys);
  }
  return Object.fromEntries([...keysOf].map(([group, keys]) => [group, sizeOfKeys([...keys])]));
}

/** The rows of the Storage page (every campaign, the decks when a deck is kept, the music, the rules booklets) and what the device holds by kind. */
export function useCounted(campaigns: readonly string[]): Counted {
  const prefs = usePicturePrefs();
  const read = useCallback(() => counted(campaigns, prefs.entries), [campaigns, prefs.entries]);
  const text = useSyncExternalStore(subscribeVersion, read, () => NOTHING_COUNTED);
  return useMemo(() => decodeCounted(text), [text]);
}
