// The words the Profile and History's Profile row use (docs/design-system.md, Profile). Pure. A figure the runs could not know is
// left out of its line, never shown as 0.
import { dateWords, plural } from "../history/words";
import type { Tally } from "../../campaign/profile/profile";
import type { CauseFigures } from "../../campaign/profile/endings";
import type { Streak } from "../../campaign/profile/pace";

/** "59%", or null with no game. */
export function rateWords(rate: number | null): string | null {
  return rate == null ? null : `${Math.round(rate * 100)}%`;
}

/** "46 h" from two hours up, "1 h 20 min" up to two, "42 min" under an hour, "0 min" for none. */
export function playedWords(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 120) return `1 h ${String(minutes % 60).padStart(2, "0")} min`;
  return `${Math.round(minutes / 60)} h`;
}

/** "64 games · 59% won · 46 h played": under the History row's name. The time is left out when no run counted any. */
export function totalsLine(total: Tally & { activeMs: number }): string {
  return [plural(total.games, "game"), rateWords(total.rate) ? `${rateWords(total.rate)} won` : null, total.activeMs > 0 ? `${playedWords(total.activeMs)} played` : null].filter((part) => part != null).join(" · ");
}

/** "12 games · 5 rounds on average" (the average only when a run knew its rounds). */
export function questLine(games: number, averageRounds: number | null): string {
  const rounds = averageRounds == null ? null : `${Math.round(averageRounds)} ${Math.round(averageRounds) === 1 ? "round" : "rounds"} on average`;
  return [plural(games, "game"), rounds].filter((part) => part != null).join(" · ");
}

/** "Spirit · 27 games". */
export function heroLine(sphereName: string | null, games: number): string {
  return [sphereName, plural(games, "game")].filter((part) => part != null).join(" · ");
}

export const PROFILE_EMPTY = "No game yet. Finish a scenario and your figures start here.";

/** "3 × Threat reached the elimination level, 1 × Doom", at most `limit` causes. */
export function causeLine(causes: readonly CauseFigures[], limit = 3): string {
  const shown = causes.slice(0, limit).map((one) => `${one.games} × ${one.cause}`);
  return causes.length > limit ? `${shown.join(", ")} and ${causes.length - limit} more` : shown.join(", ");
}

/** "38", the average threat to the whole number. */
export const threatWords = (threat: number): string => String(Math.round(threat));

/** "Highest seat's threat, averaged over 20 games" under the average threat. */
export const threatLine = (games: number): string => `Highest seat's threat, averaged over ${plural(games, "game")}`;

/** "5 rounds · 24 Oct 2026" (the day in the player's own time zone, as History shows it), each part left out when unknown. */
export function escapeLine(rounds: number | null, endedAt: number | null): string | null {
  const parts = [rounds == null ? null : plural(rounds, "round"), endedAt == null ? null : dateWords(endedAt)].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "12 games" under a difficulty, a mode card or a deck kind. */
export const gamesLine = (games: number): string => plural(games, "game");

/** "From 41 of 64 games", or null when every game has its facts. */
export function sourceWords(games: number, of: number): string | null {
  return games < of ? `From ${games} of ${of} games` : null;
}

/** "Combat 31, Quest 3": a list of counts in order, at most `limit`. */
export function countsLine(entries: readonly { name: string; count: number }[], limit = 4): string {
  return entries.slice(0, limit).map((entry) => `${entry.name} ${entry.count}`).join(", ");
}

/** "1.5": heroes lost for each game, one decimal. */
export const perGameWords = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/** "1 win", "3 wins". */
export const winWords = (games: number): string => `${games} ${games === 1 ? "win" : "wins"}`;

/** "1 loss", "3 losses". */
export const lossWords = (games: number): string => `${games} ${games === 1 ? "loss" : "losses"}`;

/** "3 wins" or "1 loss": the current streak. */
export const streakWords = (streak: Streak): string => (streak.result === "won" ? winWords(streak.games) : lossWords(streak.games));

/** "3.2" a week, or "12" from ten up. */
export const weeklyWords = (perWeek: number): string => (perWeek >= 10 ? String(Math.round(perWeek)) : (Math.round(perWeek * 10) / 10).toString());

/** "5 of 9" for a box's quests won. */
export const progressWords = (won: number, total: number): string => `${won} of ${total}`;

/** "Not won yet: A, B and 2 more" or "Every quest won", at most `limit` names. */
export function unwonLine(names: readonly string[], limit = 3): string {
  if (names.length === 0) return "Every quest won";
  const shown = names.slice(0, limit).join(", ");
  return `Not won yet: ${names.length > limit ? `${shown} and ${names.length - limit} more` : shown}`;
}

/** "Aragorn and Gimli". */
export const pairWords = (a: string, b: string): string => `${a} and ${b}`;

export const COMPARE_BUTTON = "Compare with all players";
export const COMPARE_NOTE = "Gets the community totals. Nothing about you is sent.";
export const COMPARE_HIDE = "Hide";
export const COMPARE_FAILED = "Could not load the totals.";
export const COMPARE_RETRY = "Try again";
export const COMPARE_LOADING = "Loading the totals";
/** What a quest or a hero reads when the totals hold fewer games than their floor, or none for it. */
export const TOO_FEW = "Too few shared games";

/** "All players 71%": the line under a row, and the words a screen reader hears for the mark. */
export const allPlayersWords = (rate: number): string => `All players ${Math.round(rate * 100)}%`;

/** "The mark on each bar shows all players: 1,204 shared games, as of 14 Dec 2026." (the day is the UTC day the server made them.) The mark's colour is the theme's text colour, so the line does not name one. */
export function compareNote(madeAt: number, games: number): string {
  const day = new Date(madeAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `The mark on each bar shows all players: ${games.toLocaleString("en-GB")} shared ${games === 1 ? "game" : "games"}, as of ${day}.`;
}
