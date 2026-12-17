// What the web app's Storage page counts (docs/design-system.md, Pictures on this device): every row's files and bytes, here and in all, and what the device holds by kind, as the one string
// the hook compares (rows.ts, encodeCounted). It reads the page's session (the file list, the keys on the device), so the hook that calls it (storage-hooks.ts) says when either changed.
import { wordsNow, type Words } from "../../../ui/words";
import { languageHeldBytes } from "./language";
import { heldKeys, version } from "./here";
import { BOOKLETS_GROUP, bytesOf, campaignGroup, groupKind, groupName, missingOf, MUSIC_GROUP, sizeWords } from "../storage/plan";
import { DECKS_ROW, encodeCounted, OFFICIAL_GROUP, type RowCount, type Shares } from "../storage/rows";
import { campaignKeys, entryKeys, fileKeys, session } from "./session";
import type { Entry } from "./state";

const sizeOfKeys = (keys: readonly string[]): number => bytesOf(keys, session.files.sizeOf);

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
  const held = heldKeys();
  const mine = keys.filter((key) => held.has(key));
  return { id, held: mine.length, total: keys.length, heldBytes: sizeOfKeys(mine), totalBytes: whole ? sizeOfWhole(keys) : sizeOfKeys(keys), wanted: missingOf(asked, held).length };
}

/**
 * The page's rows and shares as one string. A row for every campaign (`wanted` counts what its kept entry asked for and still lacks, a part of the campaign where the entry holds scenarios), one
 * for the decks when a deck is kept (the union of their cards' pictures), one each for the music and the rules booklets where the file list names files of the kind; then the bytes on the device
 * by kind, the card pictures being what is held that is neither music nor a booklet's file.
 */
export function counted(campaigns: readonly string[], entries: readonly Entry[]): string {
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
  const held = heldKeys();
  const here = (kind: "music" | "booklets"): number => sizeOfKeys(fileKeys(kind).filter((key) => held.has(key)));
  const music = here(MUSIC_GROUP);
  const booklets = here(BOOKLETS_GROUP);
  // The language pictures are card pictures the page kept in the same cache, though no key of the build names them.
  const shares: Shares = { pictures: sizeOfKeys([...held]) - music - booklets + languageHeldBytes(), music, booklets };
  return encodeCounted(rows, shares, groupBytes(campaigns, held));
}

// What each group of campaigns holds on the device: the files of its campaigns, each counted once, though two campaigns share a card. Nothing while the build lists no fan-made campaign.
function groupBytes(campaigns: readonly string[], held: ReadonlySet<string>): Record<string, number> {
  if (session.files.fanMadeCampaigns.length === 0) return {};
  const keysOf = new Map<string, Set<string>>();
  for (const id of campaigns) {
    const group = session.files.campaignOrigin(id) ?? OFFICIAL_GROUP;
    const keys = keysOf.get(group) ?? new Set<string>();
    for (const key of campaignKeys(id)) if (held.has(key)) keys.add(key);
    keysOf.set(group, keys);
  }
  return Object.fromEntries([...keysOf].map(([group, keys]) => [group, sizeOfKeys([...keys])]));
}

// The bytes on the device, worked out once for each announced change of the held keys and each file list: Settings' first page asks on every render.
let heldSize: { of: unknown; at: number; bytes: number } | null = null;

/** The bytes of every file the device holds. 0 while the build's list of sizes is not loaded. */
export function heldBytes(): number {
  if (heldSize?.of !== session.files || heldSize.at !== version()) heldSize = { of: session.files, at: version(), bytes: sizeOfKeys([...heldKeys()]) };
  return heldSize.bytes + languageHeldBytes();
}

/** The line under Storage on Settings' first page: what the downloads weigh on this device. */
export function storageLine(bytes: number, w: Words = wordsNow()): string {
  return bytes === 0 ? w.storageLineNone : w.groupSize({ size: sizeWords(bytes, w) });
}
