// The words the Profile and History's Profile row use (docs/design-system.md, Profile). Pure. A figure the runs could not know is
// left out of its line, never shown as 0.
import { dateWords } from "../history/words";
import type { Tally } from "../../campaign/profile/profile";
import type { CauseFigures } from "../../campaign/profile/endings";
import type { Streak } from "../../campaign/profile/pace";
import { wordsNow, type Words } from "../../ui/words";
import { sphereLabel } from "../kit/sphere-mark";

/** "59%", or null with no game. */
export function rateWords(rate: number | null): string | null {
  return rate == null ? null : `${Math.round(rate * 100)}%`;
}

/** "46 h" from two hours up, "1 h 20 min" up to two, "42 min" under an hour, "0 min" for none. */
export function playedWords(ms: number, w: Words = wordsNow()): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 60) return w.pfPlayedMin({ n: minutes });
  if (minutes < 120) return w.pfPlayedHourMin({ min: String(minutes % 60).padStart(2, "0") });
  return w.pfPlayedHours({ n: Math.round(minutes / 60) });
}

/** "64 games · 59% won · 46 h played": under the History row's name. The time is left out when no run counted any. */
export function totalsLine(total: Tally & { activeMs: number }, w: Words = wordsNow()): string {
  return [w.pfGames({ n: total.games }), rateWords(total.rate) ? w.pfWon({ rate: rateWords(total.rate) ?? "" }) : null, total.activeMs > 0 ? w.pfPlayed({ time: playedWords(total.activeMs, w) }) : null].filter((part) => part != null).join(" · ");
}

/** "12 games · 5 rounds on average" (the average only when a run knew its rounds). */
export function questLine(games: number, averageRounds: number | null, w: Words = wordsNow()): string {
  const rounds = averageRounds == null ? null : w.pfRoundsAverage({ n: Math.round(averageRounds) });
  return [w.pfGames({ n: games }), rounds].filter((part) => part != null).join(" · ");
}

/** "Spirit · 27 games". */
export function heroLine(sphereName: string | null, games: number, w: Words = wordsNow()): string {
  return [sphereName == null ? null : sphereLabel(sphereName, w), w.pfGames({ n: games })].filter((part) => part != null).join(" · ");
}

/** "3 × Threat reached the elimination level, 1 × Doom", at most `limit` causes. */
export function causeLine(causes: readonly CauseFigures[], limit = 3, w: Words = wordsNow()): string {
  const shown = causes.slice(0, limit).map((one) => `${one.games} × ${one.cause}`);
  return causes.length > limit ? w.pfAndMore({ list: shown.join(", "), more: causes.length - limit }) : shown.join(", ");
}

/** "38", the average threat to the whole number. */
export const threatWords = (threat: number): string => String(Math.round(threat));

/** "Highest seat's threat, averaged over 20 games" under the average threat. */
export const threatLine = (games: number, w: Words = wordsNow()): string => w.pfThreatAverage({ games: w.pfGames({ n: games }) });

/** "5 rounds · 24 Oct 2026" (the day in the player's own time zone, as History shows it), each part left out when unknown. */
export function escapeLine(rounds: number | null, endedAt: number | null, w: Words = wordsNow()): string | null {
  const parts = [rounds == null ? null : w.pfRounds({ n: rounds }), endedAt == null ? null : dateWords(endedAt, w)].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "12 games" under a difficulty, a mode card or a deck kind. */
export const gamesLine = (games: number, w: Words = wordsNow()): string => w.pfGames({ n: games });

/** "From 41 of 64 games", or null when every game has its facts. */
export function sourceWords(games: number, of: number, w: Words = wordsNow()): string | null {
  return games < of ? w.pfFromGames({ games, of }) : null;
}

/** "Combat 31, Quest 3": a list of counts in order, at most `limit`. */
export function countsLine(entries: readonly { name: string; count: number }[], limit = 4): string {
  return entries.slice(0, limit).map((entry) => `${entry.name} ${entry.count}`).join(", ");
}

/** "1.5": heroes lost for each game, one decimal. */
export const perGameWords = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/** "1 win", "3 wins". */
export const winWords = (games: number, w: Words = wordsNow()): string => w.pfWinWords({ games });

/** "1 loss", "3 losses". */
export const lossWords = (games: number, w: Words = wordsNow()): string => w.pfLossWords({ games });

/** "3 wins" or "1 loss": the current streak. */
export const streakWords = (streak: Streak, w: Words = wordsNow()): string => (streak.result === "won" ? winWords(streak.games, w) : lossWords(streak.games, w));

/** "3.2" a week, or "12" from ten up. */
export const weeklyWords = (perWeek: number): string => (perWeek >= 10 ? String(Math.round(perWeek)) : (Math.round(perWeek * 10) / 10).toString());

/** "5 of 9" for a box's quests won. */
export const progressWords = (won: number, total: number, w: Words = wordsNow()): string => w.pfProgressWords({ won, total });

/** "Not won yet: A, B and 2 more" or "Every quest won", at most `limit` names. */
export function unwonLine(names: readonly string[], limit = 3, w: Words = wordsNow()): string {
  if (names.length === 0) return w.pfEveryQuestWon;
  const shown = names.slice(0, limit).join(", ");
  return w.pfNotWonYet({ list: names.length > limit ? w.pfAndMore({ list: shown, more: names.length - limit }) : shown });
}

/** "Aragorn and Gimli". */
export const pairWords = (a: string, b: string, w: Words = wordsNow()): string => w.pfPairWords({ a, b });

/** "All players 71%": the line under a row, and the words a screen reader hears for the mark. */
export const allPlayersWords = (rate: number, w: Words = wordsNow()): string => w.pfAllPlayersWords({ percent: Math.round(rate * 100) });

/** "The mark on each bar shows all players: 1,204 shared games, as of 14 Dec 2026." (the day is the UTC day the server made them.) The mark's colour is the theme's text colour, so the line does not name one. */
export function compareNote(madeAt: number, games: number, w: Words = wordsNow()): string {
  const day = new Date(madeAt).toLocaleDateString(w.dateLocale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return w.pfCompareMark({ games: games.toLocaleString(w.coLocale), one: games === 1, day });
}
