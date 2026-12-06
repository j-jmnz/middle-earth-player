// The rows of the web app's Storage page (docs/design-system.md, Pictures on this device), pure: what one row counts, the state it shows, its words and its one main button. The hook that
// counts them is storage-hooks.ts; the page is settings/web/storage-page.tsx. A row is a campaign, the decks, the music or the rules booklets.
import { groupKind, sizeWords, type Keep } from "./plan";

/**
 * What a row counts. `held` of `total` files are on the device, weighing `heldBytes` of `totalBytes` (0 while the build's list of sizes is not loaded); `wanted` is how many files its kept group
 * asked for and still lacks.
 */
export type RowCount = { id: string; held: number; total: number; heldBytes: number; totalBytes: number; wanted: number };

export const NO_ROW: RowCount = { id: "", held: 0, total: 0, heldBytes: 0, totalBytes: 0, wanted: 0 };

export type RowState = "ready" | "downloading" | "paused" | "none";

/**
 * A row's state. Ready when every file is here. Downloading while the queue works and this row is wanted: Download everything is on, or its kept group still lacks files. Paused when the player
 * stopped it, or when it is wanted and the queue is not working (no network, no room). Otherwise Not downloaded, which a row holding the first scenarios of a campaign also says: its size line
 * and its bar show the part that is here.
 */
export function rowState(row: RowCount, at: { busy: boolean; everything: boolean; keep: Keep }): RowState {
  if (row.total === 0) return "none";
  if (row.held === row.total) return "ready";
  const wanted = at.everything || (at.keep === "kept" && row.wanted > 0);
  if (wanted) return at.busy ? "downloading" : "paused";
  return at.keep === "stopped" ? "paused" : "none";
}

/** The share on the device as a whole percent: by size where the sizes are known, else by the count of files. */
export function rowPercent(row: RowCount): number {
  if (row.totalBytes > 0) return Math.floor((row.heldBytes * 100) / row.totalBytes);
  return row.total === 0 ? 0 : Math.floor((row.held * 100) / row.total);
}

export function stateLabel(state: RowState, percent: number): string {
  if (state === "ready") return "Ready offline";
  if (state === "downloading") return `Downloading ${percent}%`;
  return state === "paused" ? "Paused" : "Not downloaded";
}

const MB = 1024 * 1024;

/** A part of a whole as a player reads it, the unit said once: "61 of 156 MB", "0.4 of 1.2 GB". */
export function partWords(part: number, whole: number): string {
  if (whole / MB < 1) return sizeWords(whole);
  if (whole / MB < 1000) return `${Math.round(part / MB)} of ${Math.round(whole / MB)} MB`;
  return `${(part / (1024 * MB)).toFixed(1)} of ${(whole / (1024 * MB)).toFixed(1)} GB`;
}

/**
 * The size line: the size when ready, "171 MB to download" when nothing is here, else the part that is here. A row with no Download (`why`, words.ts `noDownloadLine`) says why in place of
 * "to download", and after the part that is here. Empty while the sizes are not known.
 */
export function sizeLine(row: RowCount, state: RowState, why?: string | null): string {
  if (row.totalBytes === 0) return "";
  if (state === "ready") return sizeWords(row.totalBytes);
  if (row.held === 0) return why ?? `${sizeWords(row.totalBytes)} to download`;
  const part = partWords(row.heldBytes, row.totalBytes);
  return why ? `${part} · ${why}` : part;
}

/** A bar shows on a row that is started and not complete. */
export function barShows(row: RowCount, state: RowState): boolean {
  return state !== "ready" && (row.held > 0 || state === "downloading");
}

export type MainAction = { label: "Download" | "Pause" | "Resume"; does: "start" | "stop" };

/**
 * The row's one main button, named for its state: Download, Pause, Resume. None on a row that is ready, and none while Download everything is on: that download is the mode's, and a row cannot
 * be paused apart from it. `offered` is false for a campaign the setting or the Collection does not let download (which.ts, `groupOffered`): it has no Download.
 */
export function mainAction(state: RowState, everything: boolean, offered = true): MainAction | null {
  if (state === "ready" || everything || !offered) return null;
  if (state === "downloading") return { label: "Pause", does: "stop" };
  return state === "paused" ? { label: "Resume", does: "start" } : { label: "Download", does: "start" };
}

/** What the device holds, by kind, in bytes. */
export type Shares = { pictures: number; music: number; booklets: number };

export const shareTotal = (shares: Shares): number => shares.pictures + shares.music + shares.booklets;

/** The widths of the total's bar, in whole percents that add to 100 (0 each when nothing is here); a kind that is here is never drawn narrower than 1. */
export function shareWidths(shares: Shares): Shares {
  const total = shareTotal(shares);
  if (total === 0) return { pictures: 0, music: 0, booklets: 0 };
  const width = (bytes: number) => (bytes === 0 ? 0 : Math.max(1, Math.round((bytes * 100) / total)));
  const music = width(shares.music);
  const booklets = width(shares.booklets);
  return { pictures: shares.pictures === 0 ? 0 : Math.max(1, 100 - music - booklets), music, booklets };
}

/** The id of the decks' row: every kept deck's group, as one. */
export const DECKS_ROW = "decks";

type Kept = { id: string; on: boolean };

/** The group ids a row stands for: the decks' row is every kept deck's group; any other row's id is its group's. */
export function groupsOf(id: string, entries: readonly Kept[]): string[] {
  return id === DECKS_ROW ? entries.filter((entry) => groupKind(entry.id) === "deck").map((entry) => entry.id) : [id];
}

/** Where a row's kept group stands: none kept, kept and wanted, or stopped by the player. The decks' row is kept while any deck's group is wanted. */
export function keepOf(id: string, entries: readonly Kept[]): Keep {
  const ids = new Set(groupsOf(id, entries));
  const mine = entries.filter((entry) => ids.has(entry.id));
  if (mine.length === 0) return "none";
  return mine.some((entry) => entry.on) ? "kept" : "stopped";
}

/** The id of the official group among the groups' sizes; a fan-made group's is its publisher's id. */
export const OFFICIAL_GROUP = "official";

export type CampaignGroups = { official: RowCount[]; fanMade: { publisher: string; rows: RowCount[] }[] };

// The publisher's group in `fanMade`, added at the end the first time one of its campaigns comes.
function publisherGroup(fanMade: CampaignGroups["fanMade"], publisher: string): RowCount[] {
  const found = fanMade.find((each) => each.publisher === publisher);
  if (found) return found.rows;
  const added = { publisher, rows: [] };
  fanMade.push(added);
  return added.rows;
}

/** The campaign rows split into the Official group and a Fan-made group for each publisher, in the order the rows come. `originOf` gives a campaign's publisher id, null when it is official. */
export function groupCampaigns(rows: readonly RowCount[], originOf: (campaignId: string) => string | null): CampaignGroups {
  const groups: CampaignGroups = { official: [], fanMade: [] };
  for (const row of rows) {
    const publisher = originOf(row.id);
    (publisher === null ? groups.official : publisherGroup(groups.fanMade, publisher)).push(row);
  }
  return groups;
}

// --- The hook's snapshot: one string a store can compare, so a tick that changes nothing renders nothing ---
/** `groups` is what each group of campaigns holds on the device, in bytes, by `OFFICIAL_GROUP` or a publisher's id; empty while the build lists no fan-made campaign. */
export type Counted = { rows: RowCount[]; shares: Shares; groups: Record<string, number> };

export const NOTHING_COUNTED = "\n0\t0\t0";

// A group's line starts with "#", which no campaign's id does.
export function encodeCounted(rows: readonly RowCount[], shares: Shares, groups: Readonly<Record<string, number>> = {}): string {
  const lines = [...rows.map((row) => [row.id, row.held, row.total, row.heldBytes, row.totalBytes, row.wanted].join("\t")), ...Object.entries(groups).map(([id, bytes]) => `#${id}\t${bytes}`)];
  return `${lines.join("\n")}\n${shares.pictures}\t${shares.music}\t${shares.booklets}`;
}

export function decodeCounted(text: string): Counted {
  const lines = text.split("\n");
  const [pictures = 0, music = 0, booklets = 0] = (lines.pop() ?? "").split("\t").map(Number);
  const groups: Record<string, number> = {};
  const rows: RowCount[] = [];
  for (const line of lines.filter(Boolean)) {
    if (line.startsWith("#")) {
      const [id = "", bytes = "0"] = line.slice(1).split("\t");
      groups[id] = Number(bytes);
      continue;
    }
    const [id = "", held = "0", total = "0", heldBytes = "0", totalBytes = "0", wanted = "0"] = line.split("\t");
    rows.push({ id, held: Number(held), total: Number(total), heldBytes: Number(heldBytes), totalBytes: Number(totalBytes), wanted: Number(wanted) });
  }
  return { rows, shares: { pictures, music, booklets }, groups };
}
