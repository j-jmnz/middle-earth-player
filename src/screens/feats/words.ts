// The words of the Feats screens (docs/design-system-feats.md): the tier words, the families' subtitles, the counts, the progress lines, the sheet's rows and what a screen reader hears for a tile, a cell and
// a sheet. Pure, so a test reads them. Nothing here reads the clock: a date is shown from the row's stored time and read by nothing (docs/brief.md, Feats).
import type { Feat, Tier } from "../../campaign/feats/catalogue";
import type { Progress } from "../../campaign/feats/judge";
import type { RunRecord } from "../../campaign/runs";
import { seatWord } from "../data/seats";

export const TIER_WORDS: Readonly<Record<Tier, string>> = { stone: "Stone", silver: "Silver", gold: "Gold", nightmare: "Nightmare", slayer: "Slayer", kindred: "Kindred", mithril: "Mithril" };

/** The subtitle of each family, under its tier word (user instruction, 2026-12-10). */
export const TIER_SECTIONS: Readonly<Record<Tier, string>> = {
  stone: "The road begins",
  silver: "Many paths",
  gold: "Songs of renown",
  nightmare: "Shadows deepen",
  slayer: "Bane of the Enemy",
  kindred: "Fellowship of kin",
  mithril: "Beyond all price",
};

export const NOT_EARNED = "Not earned";
export const SHOW_OPTIONS = ["all", "earned", "ahead"] as const;
export type ShowOption = (typeof SHOW_OPTIONS)[number];
export const SHOW_WORDS: Readonly<Record<ShowOption, string>> = { all: "All", earned: "Earned", ahead: NOT_EARNED };

/** The two views of a family's page: the grid of cells and the list of rows. */
export const VIEW_OPTIONS = ["grid", "list"] as const;
export type ViewOption = (typeof VIEW_OPTIONS)[number];
export const VIEW_WORDS: Readonly<Record<ViewOption, string>> = { grid: "Grid", list: "List" };

export const LATEST_HEAD = "Latest";

/** A family's count, "7 of 18": its own feats only, never a total across the families and never a percentage (docs/brief.md, Feats). */
export const countWords = (earned: number, total: number): string => `${earned} of ${total}`;

/** The meter's text for a screen reader, "7 of 18 earned". */
export const meterText = (earned: number, total: number): string => `${countWords(earned, total)} earned`;

/** The meter's reading for a screen reader: a progress bar from 0 to the family's size, "7 of 18 earned". */
export const meterAccess = (earned: number, total: number) => ({ accessibilityRole: "progressbar" as const, accessibilityValue: { min: 0, max: total, now: earned, text: meterText(earned, total) } });

/** A family tile to a screen reader: "Silver, Many paths, 7 of 18 earned". */
export const tileLabel = (tier: Tier, earned: number, total: number): string => `${TIER_WORDS[tier]}, ${TIER_SECTIONS[tier]}, ${meterText(earned, total)}`;

/** The line on a family's page that has no cell for the Show choice. */
export const emptyPageLine = (show: ShowOption): string => (show === "earned" ? "No feat of this family is earned yet." : "Every feat of this family is earned.");

/** The date under a badge, from the stored time: "2 Dec 2026". */
export function shortDay(at: number): string {
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** The date a feat was earned, from the stored time: "2 December 2026". */
export function dayWords(at: number): string {
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** What a counted feat counts, in its own words: "wins", "scenarios won". */
export function unitOf(feat: Feat): string {
  const condition = feat.condition;
  switch (condition.form) {
    case "count": {
      if (condition.of === "runs") return "wins";
      if (condition.of === "scenarios") return condition.checks.some((check) => check.check === "difficulty") ? "Nightmare scenarios won" : "scenarios won";
      return condition.of;
    }
    case "destroy":
      return `${condition.trait} enemies destroyed`;
    case "cover":
      return condition.nightmare ? "Nightmare scenarios won" : "scenarios won";
    case "log":
      return "campaigns";
    case "all":
      return "feats earned";
    default:
      return "";
  }
}

const SINGULAR: Readonly<Record<string, string>> = { wins: "win", scenarios: "scenario", enemies: "enemy", campaigns: "campaign", feats: "feat", heroes: "hero", decks: "deck" };

/** The unit for a count: "1 win", "14 wins". */
export const unitFor = (feat: Feat, count: number): string => (count === 1 ? unitOf(feat).replace(/\b[a-z]+\b/, (word) => SINGULAR[word] ?? word) : unitOf(feat));

/** A feat that counts: its goal is more than one. */
export const isCounted = (progress: Progress | undefined): progress is Progress => progress != null && progress.need > 1;

/** "14 of 100 wins". */
export const progressWords = (feat: Feat, progress: Progress): string => `${progress.have} of ${progress.need} ${unitOf(feat)}`;

const stateWord = (earned: boolean): string => (earned ? "earned" : "not earned");
const tierPhrase = (feat: Feat): string => `${TIER_WORDS[feat.tier].toLowerCase()} feat`;

/** A Feats earned row: "The Three Hunters, silver feat, earned". */
export const cellLabel = (feat: Feat): string => `${feat.name}, ${tierPhrase(feat)}, earned`;

/** A badge cell of a family's page, of Latest or of a search result: "The Three Hunters, silver feat, earned 2 December 2026", or "..., not earned". */
export const badgeLabel = (feat: Feat, at: number | null): string => `${feat.name}, ${tierPhrase(feat)}, ${at == null ? stateWord(false) : `${stateWord(true)} ${dayWords(at)}`}`;

/** A cell of a family's page or a search result to a screen reader: the badge's sentence and, for a counted feat not earned, its progress, as the cell shows it: "Troll Slayer, slayer feat, not earned. 12 of 25 Troll enemies destroyed". */
export const cellSpoken = (feat: Feat, at: number | null, progress: Progress | undefined): string => `${badgeLabel(feat, at)}${at == null && isCounted(progress) ? `. ${progressWords(feat, progress)}` : ""}`;

/** The heading of the search results in the right pane of an expanded window: "12 feats found", "1 feat found". */
export const foundWords = (count: number): string => `${count} feat${count === 1 ? "" : "s"} found`;

/** A row of the list view to a screen reader: the badge's sentence, then the whole condition and, for a counted feat not earned, its progress: "A Hundred Victories, gold feat, not earned. Win ... . 14 of 100 wins". */
export const rowLabel = (feat: Feat, at: number | null, progress: Progress | undefined): string =>
  `${badgeLabel(feat, at)}. ${feat.description}${at == null && isCounted(progress) ? `. ${progressWords(feat, progress)}` : ""}`;

/** The line under a badge: the date earned, or "Not earned". */
export const badgeLine = (at: number | null): string => (at == null ? NOT_EARNED : shortDay(at));

/** The tone class of a feat's name, on a cell and on a row: bone when earned, muted when not. */
export const nameTone = (earned: boolean): string => (earned ? "text-bone" : "text-muted");

/**
 * The line under a cell's name: the date earned, in the accent; for a counted feat not earned its progress, "12 / 25"; else "Not earned". Those two are muted, not faint: the Feats pages are under the
 * reading scrim, where faint text is not set (docs/design-system.md, Backdrops).
 */
export function cellLine(at: number | null, progress: Progress | undefined): { text: string; tone: string } {
  if (at != null) return { text: shortDay(at), tone: "text-accent" };
  return { text: isCounted(progress) ? `${progress.have} / ${progress.need}` : NOT_EARNED, tone: "text-muted" };
}

/** The label of the badge on a feat's sheet, and the hint that says what a press does. */
export const ENLARGE_LABEL = "Enlarge badge";
export const ENLARGE_HINT = "Shows the badge large";
export const CLOSE_ENLARGED_LABEL = "Close the large badge";

/** What the polite live region says when the Feats earned group is added. */
export const groupAnnouncement = (names: readonly string[]): string => `Feats earned: ${names.join(", ")}`;

/** The one line under the group with Progress on: "A Hundred Victories: 14 wins". */
export const movedLine = (feat: Feat, progress: Progress): string => `${feat.name}: ${progress.have} ${unitFor(feat, progress.have)}`;

/** What counts toward a feat, for its sheet's How to earn it row. */
export function howToEarn(feat: Feat): string {
  const condition = feat.condition;
  switch (condition.form) {
    case "run":
      return "One game that meets the line above.";
    case "earlier":
      return "A win compared with your earlier games of the same scenario.";
    case "count": {
      if (condition.of === "runs") return "Each win, in any game, with no time limit.";
      const nightmare = condition.checks.some((check) => check.check === "difficulty") ? " in Nightmare" : "";
      return `Each different ${condition.of === "heroes" ? "hero" : condition.of === "decks" ? "deck" : "scenario"} you win with${nightmare}, once.`;
    }
    case "destroy":
      return `Each ${condition.trait} enemy you destroy, in any game, with no time limit.`;
    case "cover":
      return condition.nightmare ? "Each Nightmare scenario of the group that you win, once." : "Each scenario of the group that you win, once.";
    case "log":
      return "A campaign, as its log records it.";
    case "printedList":
      return "The achievements of a printed list.";
    case "all":
      return condition.of === "set" ? "Each other feat of the first set." : "Each other feat of the family.";
  }
}

/** The From your games row: how far the player's games already count, or "None yet". */
export const fromYourGames = (feat: Feat, progress: Progress | undefined): string => (isCounted(progress) && progress.have > 0 ? progressWords(feat, progress) : "None yet");

export const TIME_LIMIT_VALUE = "None. It never expires.";
export const UNLOCKS_VALUE = "No. It is a record only.";

/** The words of a run's game: "Two-handed · Normal · 9 rounds", with what the run knows. */
export function gameWords(run: RunRecord): string {
  return [seatWord(run.seatCount), run.setup?.difficulty, run.rounds != null ? `${run.rounds} round${run.rounds === 1 ? "" : "s"}` : null].filter((part): part is string => part != null).join(" · ");
}

/** The heroes of each seat of a run, by name: "Aragorn, Legolas, Gimli", seats told apart by a slash. */
export const decksWords = (run: RunRecord, nameOf: (code: string) => string): string => run.heroes.map((seat) => seat.map(nameOf).join(", ")).join(" / ");

export type SheetRow = { label: string; value: string };

/** The record an earned feat's sheet shows, top to bottom. `run` is the game that earned it, or null for a feat of no run or a run that is gone. */
export function earnedRows(at: number, run: RunRecord | null, scenario: string | null, nameOf: (code: string) => string): SheetRow[] {
  const rows: SheetRow[] = [{ label: "Earned", value: dayWords(at) }];
  if (scenario) rows.push({ label: "Scenario", value: scenario });
  if (run && run.heroes.some((seat) => seat.length > 0)) rows.push({ label: "Decks", value: decksWords(run, nameOf) });
  if (run) rows.push({ label: "Game", value: gameWords(run) });
  return rows;
}

/** The four rows of a feat ahead. */
export function aheadRows(feat: Feat, progress: Progress | undefined): SheetRow[] {
  return [
    { label: "How to earn it", value: howToEarn(feat) },
    { label: "From your games", value: fromYourGames(feat, progress) },
    { label: "Time limit", value: TIME_LIMIT_VALUE },
    { label: "Does it unlock anything", value: UNLOCKS_VALUE },
  ];
}

/** What a screen reader hears for a sheet's title: "The Three Hunters. Silver feat, earned" (the eyebrow's "·" is not read as a sentence). */
export function sheetTitleLabel(feat: Feat, earned: boolean): string {
  const tier = tierPhrase(feat);
  return `${feat.name}. ${tier.charAt(0).toUpperCase()}${tier.slice(1)}, ${earned ? "earned" : NOT_EARNED.toLowerCase()}`;
}

/** The eyebrow of a sheet: "Silver · Earned", "Gold · Not earned". */
export const sheetEyebrow = (feat: Feat, earned: boolean): string => `${TIER_WORDS[feat.tier]} · ${earned ? "Earned" : NOT_EARNED}`;

/** A feat earned in a smaller share of the shared games than this is called rare. The overline names it; a feat at or over the share has no overline, only its figure. */
export const RARE_BELOW = 0.05;
export const RARE_OVERLINE = "Rare among all players";

export type Rarity = { line: string; rare: boolean };

/**
 * How rare a feat is among the shared games: "Earned in 2% of shared games", "Earned in fewer than 1% of shared games" under one in a hundred. It is a share of games, not of players: the server holds no player to count.
 * Null when no game earned the feat or the totals hold no game (a feat of a campaign log, or one nobody has earned, gets no line).
 */
export function rarityOf(games: number, total: number): Rarity | null {
  if (games <= 0 || total <= 0) return null;
  const share = Math.min(1, games / total);
  const how = share < 0.01 ? "fewer than 1%" : `${Math.round(share * 100)}%`;
  return { line: `Earned in ${how} of shared games`, rare: share < RARE_BELOW };
}
