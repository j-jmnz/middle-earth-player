// Rules: dcce.gaining-xp, dcce.scalable-upgradable (data/rules/entries.json). What the Spend XP screen and the log's XP rows show, from the log and the
// boxes the players have picked and not yet marked. Pure: the screen draws these numbers and sends the picks to spendXp.
import type { CampaignLog } from "./log.ts";
import { NO_UPGRADED_REASON, XP_ROWS, hasUpgradedSide, levelOf, markRefusal, marksOf, pickedCount, xpGainedOf, xpSpentOf, xpUnspentOf, type Picks, type ScenarioNames, type XpRow } from "./xp.ts";

export type XpRowView = {
  code: string;
  name: string;
  kind: XpRow["kind"];
  boxes: number;
  // The boxes already marked in the log, and the ones picked now (marked when the players commit).
  marked: number;
  picked: number;
  // A scalable card's level once the picks are marked; null for an upgradable card.
  level: number | null;
  // Every box marked, with the picks counted: a scalable card is at its top level, an upgradable one is upgraded.
  full: boolean;
  // One more box can be picked now, and why not.
  canPick: boolean;
  reason: string | null;
  // What the row says beside its name ("Level 3", "2 of 4", "Upgraded"), and "+1" after it for the boxes picked and not yet marked.
  words: string;
  // Why the row is dimmed, in words a sighted player reads under the name ("After A Storm on Cobas Haven"), or null.
  note: string | null;
  // What a screen reader hears for the row.
  label: string;
};

/**
 * The words the view says, which the screen fills from the words table (this layer imports no UI). The English default is the reading the tests and the log's rows use.
 * The refusal reasons of xp.ts stay as the campaign layer words them.
 */
export type XpWords = {
  level: (level: number) => string;
  upgraded: string;
  ofBoxes: (marked: number, boxes: number) => string;
  after: (scenario: string) => string;
  noUpgraded: string;
  pending: (picked: number) => string;
  boxesOf: (boxes: number) => string;
  noneLeft: string;
  toSpend: (left: number) => string;
  picked: (picked: number, left: number) => string;
  markedLabel: (name: string, marked: number, boxes: number) => string;
  gained: (gained: number, unspent: number) => string;
};

export const ENGLISH_XP: XpWords = {
  level: (level) => `Level ${level}`,
  upgraded: "Upgraded",
  ofBoxes: (marked, boxes) => `${marked} of ${boxes}`,
  after: (scenario) => `After ${scenario}`,
  noUpgraded: NO_UPGRADED_REASON,
  pending: (picked) => `, ${picked} to mark`,
  boxesOf: (boxes) => `${boxes} boxes`,
  noneLeft: "No XP is left to spend.",
  toSpend: (left) => `${left} XP to spend. Pick a card to mark a box beside it.`,
  picked: (picked, left) => `${picked === 1 ? "1 box" : `${picked} boxes`} picked, ${left} XP left. Marked boxes can't be taken back.`,
  markedLabel: (name, marked, boxes) => `${name}, ${marked} of ${boxes} boxes marked`,
  gained: (gained, unspent) => `${gained} gained, ${unspent} unspent`,
};

export type XpView = { gained: number; spent: number; unspent: number; picked: number; left: number; scalable: XpRowView[]; upgradable: XpRowView[] };

function wordsOf(row: XpRow, total: number, say: XpWords): string {
  if (row.kind === "scalable") return say.level(total);
  return total >= row.boxes ? say.upgraded : say.ofBoxes(total, row.boxes);
}

// The scenario that must be won before the card's boxes are marked, while it is not: the dimmed row says so on screen.
function noteOf(log: CampaignLog, row: XpRow, names: ScenarioNames, say: XpWords): string | null {
  if (row.kind === "upgradable" && !hasUpgradedSide(row.code)) return say.noUpgraded;
  return row.from != null && !log.completed.includes(row.from) ? say.after(names[row.from] ?? row.from.replaceAll("-", " ")) : null;
}

function rowView(log: CampaignLog, picks: Picks, row: XpRow, names: ScenarioNames, say: XpWords): XpRowView {
  const marked = marksOf(log, row.code);
  const picked = picks[row.code] ?? 0;
  const total = marked + picked;
  const reason = markRefusal(log, picks, row.code, names);
  const words = `${wordsOf(row, marked, say)}${picked > 0 ? ` +${picked}` : ""}`;
  const pending = picked > 0 ? say.pending(picked) : "";
  return {
    code: row.code,
    name: row.name,
    kind: row.kind,
    boxes: row.boxes,
    marked,
    picked,
    level: row.kind === "scalable" ? levelOf(log, row.code) + picked : null,
    full: total >= row.boxes,
    canPick: reason == null,
    reason,
    words,
    note: noteOf(log, row, names, say),
    label: `${row.name}, ${wordsOf(row, marked, say)}${pending}, ${say.boxesOf(row.boxes)}`,
  };
}

export function xpView(log: CampaignLog, picks: Picks, names: ScenarioNames = {}, say: XpWords = ENGLISH_XP): XpView {
  const picked = pickedCount(picks);
  const unspent = xpUnspentOf(log);
  const views = XP_ROWS.map((row) => rowView(log, picks, row, names, say));
  return {
    gained: xpGainedOf(log),
    spent: xpSpentOf(log),
    unspent,
    picked,
    left: Math.max(0, unspent - picked),
    scalable: views.filter((row) => row.kind === "scalable"),
    upgradable: views.filter((row) => row.kind === "upgradable"),
  };
}

/** The sentence over the commit button: what is picked and that a mark cannot be taken back (nothing is spent until Mark, which says so). */
export function pickSentence(view: Pick<XpView, "picked" | "left">, say: XpWords = ENGLISH_XP): string {
  if (view.picked === 0) return view.left === 0 ? say.noneLeft : say.toSpend(view.left);
  return say.picked(view.picked, view.left);
}

/** The log's count for a card with boxes: "Command (Leadership), 2 of 4 boxes marked". */
export function markedLabel(name: string, marked: number, boxes: number, say: XpWords = ENGLISH_XP): string {
  return say.markedLabel(name, marked, boxes);
}

/** The log's line for XP: "5 gained, 2 unspent". */
export function xpWords(log: Pick<CampaignLog, "xpGained" | "marks">, say: XpWords = ENGLISH_XP): string {
  return say.gained(xpGainedOf(log), xpUnspentOf(log));
}

/** The log sheet's lines for the cards that have a box marked: "Command (Leadership) ■■□□", in the sheet's order. */
export function markedLines(log: Pick<CampaignLog, "marks">, kind: XpRow["kind"]): string[] {
  return markedRows(log, kind).map((row) => `${row.name} ${row.boxes}`);
}

/** The same lines as their parts: the card's code and name, and its boxes ("■■□□"), so the log can open the card. */
export function markedRows(log: Pick<CampaignLog, "marks">, kind: XpRow["kind"]): { code: string; name: string; boxes: string }[] {
  return XP_ROWS.filter((row) => row.kind === kind && marksOf(log, row.code) > 0).map((row) => {
    const marked = Math.min(marksOf(log, row.code), row.boxes);
    return { code: row.code, name: row.name, boxes: `${"\u25a0".repeat(marked)}${"\u25a1".repeat(row.boxes - marked)}` };
  });
}

/** What a screen reader hears for the log's ■□ lines of one kind, since the squares say nothing: "Command (Leadership), 2 of 4 boxes marked". */
export function markedSpeech(log: Pick<CampaignLog, "marks">, kind: XpRow["kind"], say: XpWords = ENGLISH_XP): string {
  const rows = XP_ROWS.filter((row) => row.kind === kind && marksOf(log, row.code) > 0);
  return rows.map((row) => markedLabel(row.name, Math.min(marksOf(log, row.code), row.boxes), row.boxes, say)).join(". ");
}
