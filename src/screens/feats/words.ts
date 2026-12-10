// The words of the Feats screens (docs/design-system-feats.md): the tier words, the sections' names, the progress lines, the sheet's rows and what a screen reader hears for a cell, a row, Latest and a
// section. Pure, so a test reads them. Nothing here reads the clock: a date is shown from the row's stored time and read by nothing (docs/brief.md, Feats).
import type { Feat, Tier } from "../../campaign/feats/catalogue";
import type { Progress } from "../../campaign/feats/judge";
import type { RunRecord } from "../../campaign/runs";
import { seatWord } from "../data/seats";

export const TIER_WORDS: Readonly<Record<Tier, string>> = { stone: "Stone", silver: "Silver", gold: "Gold", nightmare: "Nightmare", slayer: "Slayer", kindred: "Kindred", mithril: "Mithril" };

/** The screen name of each tier's section, under its tier word. */
export const TIER_SECTIONS: Readonly<Record<Tier, string>> = {
  stone: "First steps",
  silver: "Ways to play",
  gold: "Long roads",
  nightmare: "For Nightmare games",
  slayer: "Foes destroyed",
  kindred: "Decks of one people",
  mithril: "The last one",
};

const NOT_EARNED_WORD = "Not earned";
export const SHOW_OPTIONS = ["all", "earned", "ahead"] as const;
export type ShowOption = (typeof SHOW_OPTIONS)[number];
export const SHOW_WORDS: Readonly<Record<ShowOption, string>> = { all: "All", earned: "Earned", ahead: NOT_EARNED_WORD };

/** The Kind chips: every kind, then each tier. */
export const KIND_OPTIONS = ["every", "stone", "silver", "gold", "nightmare", "slayer", "kindred", "mithril"] as const;
export type KindOption = (typeof KIND_OPTIONS)[number];
export const KIND_WORDS: Readonly<Record<KindOption, string>> = { every: "Every kind", ...TIER_WORDS };

export const EMPTY_LATEST = "Feats are recorded at the end of a game.";
export const NO_MATCH = "No feats match these filters.";
export const NIGHTMARE_CLOSED = "Win a Nightmare game to see them";
export const NOT_EARNED = "Not earned";

/** "9 earned": the end of a section's head. No total and no percentage. */
export const earnedWords = (count: number): string => `${count} earned`;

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

/** The label line under a feat ahead: "Not earned", with its count when it counts. */
export const aheadLine = (feat: Feat, progress: Progress | undefined): string => (isCounted(progress) ? `${NOT_EARNED} · ${progressWords(feat, progress)}` : NOT_EARNED);

/** "Show 11 more", and what a screen reader hears. */
export const moreWords = (count: number): string => `Show ${count} more`;
export const moreLabel = (count: number, tier: Tier): string => `Show ${count} more ${TIER_WORDS[tier]} feats`;

const stateWord = (earned: boolean): string => (earned ? "earned" : "not earned");
const tierPhrase = (feat: Feat): string => `${TIER_WORDS[feat.tier].toLowerCase()} feat`;

/** A shelf cell, and a Feats earned row: "The Three Hunters, silver feat, earned". */
export const cellLabel = (feat: Feat): string => `${feat.name}, ${tierPhrase(feat)}, earned`;

/** A row of a feat ahead: its name, tier, state, the condition and the progress as a sentence. */
export function rowLabel(feat: Feat, progress: Progress | undefined): string {
  const parts = [`${feat.name}, ${tierPhrase(feat)}, ${stateWord(false)}.`, feat.description];
  if (isCounted(progress)) parts.push(progressWords(feat, progress));
  return parts.join(" ");
}

/** Latest: "Latest feat: The Three Hunters, silver, earned 2 December 2026 in Journey Along the Anduin". */
export function latestLabel(feat: Feat, at: number, scenario: string | null): string {
  return `Latest feat: ${feat.name}, ${TIER_WORDS[feat.tier].toLowerCase()}, earned ${dayWords(at)}${scenario ? ` in ${scenario}` : ""}`;
}

/** Latest's label line: "Journey Along the Anduin · 2 December 2026". */
export const latestLine = (at: number, scenario: string | null): string => [scenario, dayWords(at)].filter((part): part is string => part != null).join(" · ");

/** A section head to a screen reader: "Silver, ways to play, 3 earned". */
export const sectionLabel = (tier: Tier, earned: number): string => `${TIER_WORDS[tier]}, ${TIER_SECTIONS[tier].toLowerCase()}, ${earnedWords(earned)}`;

/** What the polite live region says when the Feats earned group is added. */
export const groupAnnouncement = (names: readonly string[]): string => `Feats earned: ${names.join(", ")}`;

/** The one line under the group with Progress on: "A Hundred Victories: 14 wins". */
export const movedLine = (feat: Feat, progress: Progress): string => `${feat.name}: ${progress.have} ${unitFor(feat, progress.have)}`;

/** "Win a Nightmare game to see them" as the closed row's label. */
export const closedLabel = (): string => `${TIER_WORDS.nightmare}, ${TIER_SECTIONS.nightmare.toLowerCase()}. ${NIGHTMARE_CLOSED}`;

/** What counts toward a feat, for its sheet's What counts row. */
export function whatCounts(feat: Feat): string {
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
    { label: "What counts", value: whatCounts(feat) },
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
