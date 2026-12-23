// The words of the Feats screens (docs/design-system-feats.md): the tier words, the families' subtitles, the counts, the progress lines, the sheet's rows and what a screen reader hears for a tile, a cell and
// a sheet. Pure, so a test reads them. A word the screen shows takes a trailing `w` (the words table, English when none is passed); a screen reader hears the same table's words. Nothing here reads the clock: a date is shown from the row's stored time and read by nothing (docs/brief.md, Feats).
import { TABLES } from "../../ui/words/index.ts";
import type { Feat, Tier } from "../../campaign/feats/catalogue";
import type { Progress } from "../../campaign/feats/judge";
import type { RunRecord } from "../../campaign/runs";
import { wordsNow, type Words } from "../../ui/words";

import { difficultyParts } from "../data/difficulty-words";
import { seatLabel } from "../data/seats";

/** The tier words in English, which the share card and the Discord bot print and what a screen reader hears says; the screens show `tierWord`. */
export const TIER_WORDS: Readonly<Record<Tier, string>> = { stone: TABLES.en.ftTierStone, silver: TABLES.en.ftTierSilver, gold: TABLES.en.ftTierGold, nightmare: TABLES.en.ftTierNightmare, slayer: TABLES.en.ftTierSlayer, kindred: TABLES.en.ftTierKindred, progression: TABLES.en.ftTierProgression, multiplayer: TABLES.en.ftTierMultiplayer, mithril: TABLES.en.ftTierMithril };

/** The subtitle of each family in English, under its tier word (user instruction, 2026-12-10). */
export const TIER_SECTIONS: Readonly<Record<Tier, string>> = {
  stone: TABLES.en.ftSectionStone,
  silver: TABLES.en.ftSectionSilver,
  gold: TABLES.en.ftSectionGold,
  nightmare: TABLES.en.ftSectionNightmare,
  slayer: TABLES.en.ftSectionSlayer,
  kindred: TABLES.en.ftSectionKindred,
  progression: TABLES.en.ftSectionProgression,
  multiplayer: TABLES.en.ftSectionMultiplayer,
  mithril: TABLES.en.ftSectionMithril,
};

/** The tier word as the player's language says it. */
export function tierWord(tier: Tier, w: Words = wordsNow()): string {
  const words: Readonly<Record<Tier, string>> = { stone: w.ftTierStone, silver: w.ftTierSilver, gold: w.ftTierGold, nightmare: w.ftTierNightmare, slayer: w.ftTierSlayer, kindred: w.ftTierKindred, progression: w.ftTierProgression, multiplayer: w.ftTierMultiplayer, mithril: w.ftTierMithril };
  return words[tier];
}

/** The subtitle of a family as the player's language says it. */
export function tierSection(tier: Tier, w: Words = wordsNow()): string {
  const words: Readonly<Record<Tier, string>> = { stone: w.ftSectionStone, silver: w.ftSectionSilver, gold: w.ftSectionGold, nightmare: w.ftSectionNightmare, slayer: w.ftSectionSlayer, kindred: w.ftSectionKindred, progression: w.ftSectionProgression, multiplayer: w.ftSectionMultiplayer, mithril: w.ftSectionMithril };
  return words[tier];
}

/** A feat's name and its condition in the player's language (the catalogue's English when the language has none). */
export const featName = (feat: Feat, w: Words = wordsNow()): string => w.ftName[feat.id] ?? feat.name;
export const featText = (feat: Feat, w: Words = wordsNow()): string => w.ftText[feat.id] ?? feat.description;

export const NOT_EARNED = TABLES.en.ftNotEarned;
export const SHOW_OPTIONS = ["all", "earned", "ahead"] as const;
export type ShowOption = (typeof SHOW_OPTIONS)[number];
export const showWords = (w: Words = wordsNow()): Readonly<Record<ShowOption, string>> => ({ all: w.ftShowAll, earned: w.ftShowEarned, ahead: w.ftNotEarned });

/** The two views of a family's page: the grid of cells and the list of rows. */
export const VIEW_OPTIONS = ["grid", "list"] as const;
export type ViewOption = (typeof VIEW_OPTIONS)[number];
export const viewWords = (w: Words = wordsNow()): Readonly<Record<ViewOption, string>> => ({ grid: w.ftViewGrid, list: w.ftViewList });

/** A family's count, "7 of 18": its own feats only, never a total across the families and never a percentage (docs/brief.md, Feats). */
export const countWords = (earned: number, total: number, w: Words = wordsNow()): string => w.ftCount({ earned, total });

/** The meter's text for a screen reader, "7 of 18 earned". */
export const meterText = (earned: number, total: number, w: Words = wordsNow()): string => w.a11yMeter({ count: countWords(earned, total, w) });

/** The meter's reading for a screen reader: a progress bar from 0 to the family's size, "7 of 18 earned". */
export const meterAccess = (earned: number, total: number, w: Words = wordsNow()) => ({ accessibilityRole: "progressbar" as const, accessibilityValue: { min: 0, max: total, now: earned, text: meterText(earned, total, w) } });

/** A family tile to a screen reader: "Silver, Many paths, 7 of 18 earned". */
export const tileLabel = (tier: Tier, earned: number, total: number, w: Words = wordsNow()): string => `${tierWord(tier, w)}, ${tierSection(tier, w)}, ${meterText(earned, total, w)}`;

/** The line on a family's page that has no cell for the Show choice. */
export const emptyPageLine = (show: ShowOption, w: Words = wordsNow()): string => (show === "earned" ? w.ftEmptyEarned : w.ftEmptyAhead);

/** The date under a badge, from the stored time: "2 Dec 2026". */
export function shortDay(at: number, w: Words = wordsNow()): string {
  return new Date(at).toLocaleDateString(w.dateLocale, { day: "numeric", month: "short", year: "numeric" });
}

/** The date a feat was earned, from the stored time: "2 December 2026". */
export function dayWords(at: number, w: Words = wordsNow()): string {
  return new Date(at).toLocaleDateString(w.dateLocale, { day: "numeric", month: "long", year: "numeric" });
}

/** What a counted feat counts, in its own words for a count of `count`: "wins", "scenarios won", "1 win". A feat that counts nothing has no unit. */
export function unitOf(feat: Feat, count = 2, w: Words = wordsNow()): string {
  const condition = feat.condition;
  switch (condition.form) {
    case "count": {
      if (condition.of === "runs") return w.ftUnitWins({ count });
      if (condition.of === "scenarios") return condition.checks.some((check) => check.check === "difficulty") ? w.ftUnitNightmareScenarios({ count }) : w.ftUnitScenarios({ count });
      return condition.of === "heroes" ? w.ftUnitHeroes({ count }) : w.ftUnitDecks({ count });
    }
    case "destroy":
      return w.ftUnitEnemies({ trait: condition.trait, count });
    case "cover":
      return condition.nightmare ? w.ftUnitNightmareScenarios({ count }) : w.ftUnitScenarios({ count });
    case "path":
      return condition.test === "whole" ? w.ftUnitScenarios({ count }) : w.ftUnitSteps({ count });
    case "log":
      return w.ftUnitCampaigns({ count });
    case "all":
      return w.ftUnitFeats({ count });
    default:
      return "";
  }
}

/** The unit for a count: "1 win", "14 wins". */
export const unitFor = (feat: Feat, count: number, w: Words = wordsNow()): string => unitOf(feat, count, w);

/** A feat that counts: its goal is more than one. */
export const isCounted = (progress: Progress | undefined): progress is Progress => progress != null && progress.need > 1;

/** "14 of 100 wins". */
export const progressWords = (feat: Feat, progress: Progress, w: Words = wordsNow()): string => w.ftProgress({ have: progress.have, need: progress.need, unit: unitOf(feat, progress.need, w) });

const tierPhrase = (feat: Feat, w: Words): string => w.a11yFeatPhrase({ tier: tierWord(feat.tier, w) });

/** A Feats earned row: "The Three Hunters, silver feat, earned". */
export const cellLabel = (feat: Feat, w: Words = wordsNow()): string => `${featName(feat, w)}, ${tierPhrase(feat, w)}, ${w.a11yEarned}`;

/** A badge cell of a family's page, of Latest or of a search result: "The Three Hunters, silver feat, earned 2 December 2026", or "..., not earned". */
export const badgeLabel = (feat: Feat, at: number | null, w: Words = wordsNow()): string => `${featName(feat, w)}, ${tierPhrase(feat, w)}, ${at == null ? w.a11yNotEarned : w.a11yEarnedOn({ day: dayWords(at, w) })}`;

/** A cell of a family's page or a search result to a screen reader: the badge's sentence and, for a counted feat not earned, its progress, as the cell shows it: "Troll Slayer, slayer feat, not earned. 12 of 25 Troll enemies destroyed". */
export const cellSpoken = (feat: Feat, at: number | null, progress: Progress | undefined, w: Words = wordsNow()): string => `${badgeLabel(feat, at, w)}${at == null && isCounted(progress) ? `. ${progressWords(feat, progress, w)}` : ""}`;

/** The heading of the search results in the right pane of an expanded window: "12 feats found", "1 feat found". */
export const foundWords = (count: number, w: Words = wordsNow()): string => w.ftFound({ count });

/** A row of the list view to a screen reader: the badge's sentence, then the whole condition and, for a counted feat not earned, its progress: "A Hundred Victories, gold feat, not earned. Win ... . 14 of 100 wins". */
export const rowLabel = (feat: Feat, at: number | null, progress: Progress | undefined, w: Words = wordsNow()): string =>
  `${badgeLabel(feat, at, w)}. ${featText(feat, w)}${at == null && isCounted(progress) ? `. ${progressWords(feat, progress, w)}` : ""}`;

/** The line under a badge: the date earned, or "Not earned". */
export const badgeLine = (at: number | null, w: Words = wordsNow()): string => (at == null ? w.ftNotEarned : shortDay(at, w));

/** The tone class of a feat's name, on a cell and on a row: bone when earned, muted when not. */
export const nameTone = (earned: boolean): string => (earned ? "text-bone" : "text-muted");

/**
 * The line under a cell's name: the date earned, in the accent; for a counted feat not earned its progress, "12 / 25"; else "Not earned". Those two are muted, not faint: the Feats pages are under the
 * reading scrim, where faint text is not set (docs/design-system.md, Backdrops).
 */
export function cellLine(at: number | null, progress: Progress | undefined, w: Words = wordsNow()): { text: string; tone: string } {
  if (at != null) return { text: shortDay(at, w), tone: "text-accent" };
  return { text: isCounted(progress) ? `${progress.have} / ${progress.need}` : w.ftNotEarned, tone: "text-muted" };
}

/** What the polite live region says when the Feats earned group is added. */
export const groupAnnouncement = (names: readonly string[], w: Words = wordsNow()): string => w.a11yFeatsEarned({ names: names.join(", ") });

/** The one line under the group with Progress on: "A Hundred Victories: 14 wins". */
export const movedLine = (feat: Feat, progress: Progress, w: Words = wordsNow()): string => w.ftMoved({ name: featName(feat, w), have: progress.have, unit: unitFor(feat, progress.have, w) });

/** What counts toward a feat, for its sheet's How to earn it row. */
export function howToEarn(feat: Feat, w: Words = wordsNow()): string {
  const condition = feat.condition;
  switch (condition.form) {
    case "run":
      return w.ftHowRun;
    case "earlier":
      return condition.relation === "lostBeforeInProgression" ? w.ftHowEarlierProgression : w.ftHowEarlier;
    case "count": {
      if (condition.of === "runs") return w.ftHowRuns;
      const nightmare = condition.checks.some((check) => check.check === "difficulty");
      return w.ftHowCount({ noun: condition.of === "heroes" ? w.ftNounHero : condition.of === "decks" ? w.ftNounDeck : w.ftNounScenario, nightmare });
    }
    case "destroy":
      return w.ftHowDestroy({ trait: condition.trait });
    case "cover":
      return condition.nightmare ? w.ftHowCoverNightmare : w.ftHowCover;
    case "log":
      return w.ftHowLog;
    case "path":
      return condition.test === "whole" ? w.ftHowPathWhole : w.ftHowPathSteps;
    case "printedList":
      return w.ftHowPrintedList;
    case "all":
      return condition.of === "set" ? w.ftHowAllSet : w.ftHowAllFamily;
  }
}

/** The From your games row: how far the player's games already count, or "None yet". */
export const fromYourGames = (feat: Feat, progress: Progress | undefined, w: Words = wordsNow()): string => (isCounted(progress) && progress.have > 0 ? progressWords(feat, progress, w) : w.ftNoneYet);

/** Whether a feat says that the game that earned it was dealt from a progression: every feat but the Progression family's, whose conditions say it (docs/brief.md, Feats). */
export const progressionMark = (feat: Feat, run: RunRecord): boolean => feat.tier !== "progression" && run.setup?.progression !== undefined;

/** The words of a run's game: "Two-handed · Normal · 9 rounds", with what the run knows; a house rule number says so ("Easy, 3 resources each · House rule"). `marked` adds that the game was dealt from a progression ("Normal · Progression"). */
export function gameWords(run: RunRecord, w: Words = wordsNow(), marked: boolean = false): string {
  const setup = run.setup;
  const difficulty = setup ? difficultyParts(setup.difficulty, setup.startingResources, w) : [];
  return [seatLabel(run.seatCount, w), ...difficulty, marked ? w.progKindProgression : null, run.rounds != null ? w.histRounds({ count: run.rounds }) : null].filter((part): part is string => part != null).join(" · ");
}

/** The heroes of each seat of a run, by name: "Aragorn, Legolas, Gimli", seats told apart by a slash. */
export const decksWords = (run: RunRecord, nameOf: (code: string) => string): string => run.heroes.map((seat) => seat.map(nameOf).join(", ")).join(" / ");

/** A row of a sheet: `id` is the English label, lower case with dashes, for the row's test id. */
export type SheetRow = { id: string; label: string; value: string };

/** The record an earned feat's sheet shows, top to bottom. `run` is the game that earned it, or null for a feat of no run or a run that is gone. */
export function earnedRows(feat: Feat, at: number, run: RunRecord | null, scenario: string | null, nameOf: (code: string) => string, w: Words = wordsNow()): SheetRow[] {
  const rows: SheetRow[] = [{ id: "earned", label: w.ftEarned, value: dayWords(at, w) }];
  if (scenario) rows.push({ id: "scenario", label: w.ftRowScenario, value: scenario });
  if (run && run.heroes.some((seat) => seat.length > 0)) rows.push({ id: "decks", label: w.ftRowDecks, value: decksWords(run, nameOf) });
  if (run) rows.push({ id: "game", label: w.ftRowGame, value: gameWords(run, w, progressionMark(feat, run)) });
  return rows;
}

/** The four rows of a feat ahead. */
export function aheadRows(feat: Feat, progress: Progress | undefined, w: Words = wordsNow()): SheetRow[] {
  return [
    { id: "how-to-earn-it", label: w.ftRowHow, value: howToEarn(feat, w) },
    { id: "from-your-games", label: w.ftRowFrom, value: fromYourGames(feat, progress, w) },
    { id: "time-limit", label: w.ftRowTime, value: w.ftTimeValue },
    { id: "does-it-unlock-anything", label: w.ftRowUnlock, value: w.ftUnlockValue },
  ];
}

/** What a screen reader hears for a sheet's title: "The Three Hunters. Silver feat, earned" (the eyebrow's "·" is not read as a sentence). */
export function sheetTitleLabel(feat: Feat, earned: boolean, w: Words = wordsNow()): string {
  const tier = tierPhrase(feat, w);
  return `${featName(feat, w)}. ${tier.charAt(0).toUpperCase()}${tier.slice(1)}, ${earned ? w.a11yEarned : w.a11yNotEarned}`;
}

/** The eyebrow of a sheet: "Silver · Earned", "Gold · Not earned". */
export const sheetEyebrow = (feat: Feat, earned: boolean, w: Words = wordsNow()): string => `${tierWord(feat.tier, w)} · ${earned ? w.ftEarned : w.ftNotEarned}`;

/** A feat earned in a smaller share of the shared games than this is called rare. The overline names it; a feat at or over the share has no overline, only its figure. */
export const RARE_BELOW = 0.05;

export type Rarity = { line: string; rare: boolean };

/**
 * How rare a feat is among the shared games: "Earned in 2% of shared games", "Earned in fewer than 1% of shared games" under one in a hundred. It is a share of games, not of players: the server holds no player to count.
 * Null when no game earned the feat or the totals hold no game (a feat of a campaign log, or one nobody has earned, gets no line).
 */
export function rarityOf(games: number, total: number, w: Words = wordsNow()): Rarity | null {
  if (games <= 0 || total <= 0) return null;
  const share = Math.min(1, games / total);
  return { line: share < 0.01 ? w.ftEarnedInFew : w.ftEarnedInShare({ pct: Math.round(share * 100) }), rare: share < RARE_BELOW };
}
