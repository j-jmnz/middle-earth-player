// The rows of the web app's Storage page (docs/design-system.md, Pictures on this device), pure: what one row counts, the state it shows, its words and its one main button. The hook that
// counts them is storage-hooks.ts; the page is settings/web/storage-page.tsx. A row is a campaign, the decks, the music or the rules booklets.
import { wordsNow, type Words } from "../../../ui/words";
import { groupKind, sizeWords, type Keep } from "./plan";

/**
 * What a row counts. `held` of `total` files are on the device, weighing `heldBytes` of `totalBytes` (0 while the build's list of sizes is not loaded); `wanted` is how many files its kept group
 * asked for and still lacks.
 */
export type RowCount = { id: string; held: number; total: number; heldBytes: number; totalBytes: number; wanted: number };

export type RowState = "ready" | "downloading" | "paused" | "partly" | "none";

/**
 * A row's state. Ready when every file is here. Downloading while the queue works and this row is wanted: Download everything is on, or its kept group still lacks files. Paused when the player
 * stopped it, or when it is wanted and the queue is not working (no network, no room). Otherwise Partly downloaded while some of its files are here (the first scenarios of a campaign, the
 * pictures another download shares with it), with its size line and its bar showing the part, and Not downloaded when none is.
 */
export function rowState(row: RowCount, at: { busy: boolean; everything: boolean; keep: Keep }): RowState {
  if (row.total === 0) return "none";
  if (row.held === row.total) return "ready";
  const wanted = at.everything || (at.keep === "kept" && row.wanted > 0);
  if (wanted) return at.busy ? "downloading" : "paused";
  if (at.keep === "stopped") return "paused";
  return row.held > 0 ? "partly" : "none";
}

/** The share on the device as a whole percent: by size where the sizes are known, else by the count of files. */
export function rowPercent(row: RowCount): number {
  if (row.totalBytes > 0) return Math.floor((row.heldBytes * 100) / row.totalBytes);
  return row.total === 0 ? 0 : Math.floor((row.held * 100) / row.total);
}

/** A row's state in words. A render passes the table it reads (`w`), so a language change reaches it. */
export function stateLabel(state: RowState, percent: number, w: Words = wordsNow()): string {
  if (state === "ready") return w.stateReady;
  if (state === "downloading") return w.stateDownloading({ percent });
  if (state === "paused") return w.statePaused;
  return state === "partly" ? w.statePartly : w.stateNone;
}

const MB = 1024 * 1024;

/** A part of a whole as a player reads it, the unit said once: "61 of 156 MB", "0.4 of 1.2 GB". */
export function partWords(part: number, whole: number, w: Words = wordsNow()): string {
  if (whole / MB < 1) return sizeWords(whole, w);
  if (whole / MB < 1000) return w.sizePartMb({ part: Math.round(part / MB), whole: Math.round(whole / MB) });
  return w.sizePartGb({ part: (part / (1024 * MB)).toFixed(1).replace(".", w.decimalSeparator), whole: (whole / (1024 * MB)).toFixed(1).replace(".", w.decimalSeparator) });
}

/**
 * The size line: the size when ready, "171 MB to download" when nothing is here, else the part that is here. A row with no Download (`why`, words.ts `noDownloadLine`) says why in place of
 * "to download", and after the part that is here. Empty while the sizes are not known.
 */
export function sizeLine(row: RowCount, state: RowState, why?: string | null, w: Words = wordsNow()): string {
  if (row.totalBytes === 0) return "";
  if (state === "ready") return sizeWords(row.totalBytes, w);
  if (row.held === 0) return why ?? w.sizeToDownload({ size: sizeWords(row.totalBytes, w) });
  const part = partWords(row.heldBytes, row.totalBytes, w);
  return why ? `${part} · ${why}` : part;
}

/** A bar shows on a row that is started and not complete. */
export function barShows(row: RowCount, state: RowState): boolean {
  return state !== "ready" && (row.held > 0 || state === "downloading");
}

/** The bar's part and whole: by size where the sizes are known, else by the count of files. */
export const barPart = (row: RowCount): { value: number; max: number } => (row.totalBytes > 0 ? { value: row.heldBytes, max: row.totalBytes } : { value: row.held, max: row.total });

export type MainAction = { label: "Download" | "Pause" | "Resume"; does: "start" | "stop" | "resume" };

/**
 * The row's one main button, named for its state: Download, Pause, Resume. Download takes the whole group; Resume goes on with the group as it is kept, so a campaign kept for its first scenarios
 * resumes those (controller.ts: startGroup, resumeGroup). None on a row that is ready, and none while Download everything is on: that download is the mode's, and a row cannot be paused apart
 * from it. `offered` is false for a campaign the setting does not let download (which.ts, `groupOffered`): it has no Download.
 */
export function mainAction(state: RowState, everything: boolean, offered = true): MainAction | null {
  if (state === "ready" || everything || !offered) return null;
  if (state === "downloading") return { label: "Pause", does: "stop" };
  return state === "paused" ? { label: "Resume", does: "resume" } : { label: "Download", does: "start" };
}

/** What the device holds, by kind, in bytes. */
export type Shares = { pictures: number; music: number; booklets: number };

export const shareTotal = (shares: Shares): number => shares.pictures + shares.music + shares.booklets;

const KINDS = ["pictures", "music", "booklets"] as const;

/** The widths of the total's bar, in whole percents that add to 100 (0 each when nothing is here); a kind that is here is never drawn narrower than 1. */
export function shareWidths(shares: Shares): Shares {
  const total = shareTotal(shares);
  const widths: Shares = { pictures: 0, music: 0, booklets: 0 };
  if (total === 0) return widths;
  let widest: (typeof KINDS)[number] = "pictures";
  let sum = 0;
  for (const kind of KINDS) {
    widths[kind] = shares[kind] === 0 ? 0 : Math.max(1, Math.round((shares[kind] * 100) / total));
    sum += widths[kind];
    if (shares[kind] > shares[widest]) widest = kind;
  }
  // The rounding and the floor of 1 can leave the sum a point or two off 100: the widest kind takes the difference, which it can spare.
  widths[widest] += 100 - sum;
  return widths;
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
