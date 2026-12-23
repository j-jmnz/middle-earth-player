// The words History shows for a run. A field the store never knew (a back-filled run's end time, threats, start) is left out,
// never invented. Pure.
import { causeWords, runEnded, type RunRecord } from "../../campaign/runs";
import { wordsNow, type Words } from "../../ui/words";
import { seatLabel } from "../data/seats";
import { whenOf } from "./list";

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** "24 Oct 2026": the day of a time in the player's own time zone, in the language of `w`. Portuguese loses its two "de" ("23 dez. 2026"), which a narrow row has no room for. */
export const dateWords = (ms: number, w: Words = wordsNow()): string => new Date(ms).toLocaleDateString(w.dateLocale, { day: "numeric", month: "short", year: "numeric" }).replace(/ de /g, " ");

/** "24 Oct 2026", or null when the run has no time. */
export function runDate(run: RunRecord, w: Words = wordsNow()): string | null {
  const when = whenOf(run);
  return when == null ? null : dateWords(when, w);
}

/** "Won", or "Lost" and the cause the engine gave. */
export function resultWords(run: RunRecord, w: Words = wordsNow()): string {
  if (runEnded(run)) return w.histEndedWith({ cause: causeWords(run.lossCause) ?? "" });
  if (run.result === "won") return w.statusWon;
  const cause = causeWords(run.lossCause);
  return cause ? w.histLostWith({ cause }) : w.statusLost;
}

/** "Aragorn, Théodred" or, two-handed, "Aragorn, Théodred / Gimli"; null with no hero known. */
export function heroesWords(seats: readonly (readonly string[])[], nameOf: (code: string) => string): string | null {
  const named = seats.map((seat) => seat.map(nameOf).join(", ")).filter((words) => words.length > 0);
  return named.length > 0 ? named.join(" / ") : null;
}

/** "True solo · Aragorn, Théodred" or, two-handed, "Two-handed · Aragorn, Théodred / Gimli". */
export function seatsWords(run: RunRecord, nameOf: (code: string) => string, w: Words = wordsNow()): string {
  return [seatLabel(run.seatCount, w), heroesWords(run.heroes, nameOf)].filter((part) => part != null).join(" · ");
}

/** "4 rounds · threat 31" or "4 rounds · threat 28 / 33"; each part left out when the store did not know it. */
export function courseWords(run: RunRecord, w: Words = wordsNow()): string | null {
  const parts = [run.rounds == null ? null : w.histRounds({ count: run.rounds }), run.threats && run.threats.length > 0 ? w.histThreat({ threats: run.threats.join(" / ") }) : null].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "Score 41 · 2 victory points · Reward: Mendor, Mendor's Support": a win's score and, in a campaign, what it earned. */
export function scoreWords(run: RunRecord, nameOf: (code: string) => string, w: Words = wordsNow()): string | null {
  if (run.result !== "won") return null;
  const parts = [
    run.score == null ? null : w.histScore({ score: run.score }),
    run.victoryPoints == null ? null : w.histVictoryPoints({ count: run.victoryPoints }),
    run.reward && run.reward.length > 0 ? w.histReward({ names: run.reward.map(nameOf).join(", ") }) : null,
  ].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** "<1 min", "42 min", "1 h 05 min", and past 24 hours "3 d 2 h". */
export function durationWords(ms: number, w: Words = wordsNow()): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return w.histLessThanMinute;
  if (minutes < 60) return w.histMinutes({ minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return w.histHoursMinutes({ hours, minutes: String(minutes % 60).padStart(2, "0") });
  return w.histDaysHours({ days: Math.floor(hours / 24), hours: hours % 24 });
}

/** The same length in words a screen reader says: "less than a minute", "42 minutes", "1 hour 5 minutes", "3 days 2 hours". */
export function durationSpoken(ms: number, w: Words = wordsNow()): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return w.spokenLessThanMinute;
  if (minutes < 60) return w.spokenMinutes({ count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 === 0 ? w.spokenHours({ count: hours }) : `${w.spokenHours({ count: hours })} ${w.spokenMinutes({ count: minutes % 60 })}`;
  const days = Math.floor(hours / 24);
  return hours % 24 === 0 ? w.spokenDays({ count: days }) : `${w.spokenDays({ count: days })} ${w.spokenHours({ count: hours % 24 })}`;
}

// The playtime of a run in a given wording: the counted time and the time away, or only the whole span when the table did not count.
function playtime(run: RunRecord, length: (ms: number) => string, joiner: string, w: Words): string | null {
  const wall = run.startedAt != null && run.endedAt != null ? Math.max(0, run.endedAt - run.startedAt) : null;
  if (run.activeMs != null) {
    const played = w.histPlayed({ length: length(run.activeMs) });
    if (wall == null) return played;
    const away = Math.max(0, wall - run.activeMs);
    return away >= 60000 ? `${played}${joiner}${w.histAway({ length: length(away) })}` : played;
  }
  return wall == null ? null : w.histInAll({ length: length(wall) });
}

/**
 * "played 42 min · away 1 h 05 min" when the table counted its foreground time (away is the rest of the wall time, left out under a
 * minute); "1 h 47 min in all" when only the two times are known; null otherwise.
 */
export function playtimeWords(run: RunRecord, w: Words = wordsNow()): string | null {
  return playtime(run, (ms) => durationWords(ms, w), " · ", w);
}

/** The playtime as a screen reader says it: "played 42 minutes, away 1 hour 5 minutes", "1 hour 47 minutes in all". */
export function playtimeSpoken(run: RunRecord, w: Words = wordsNow()): string | null {
  return playtime(run, (ms) => durationSpoken(ms, w), ", ", w);
}

/** "continued after an update": a game finished across an update that changed the rules, continued from a saved table (run.rebased). */
export function rebasedWords(run: RunRecord, w: Words = wordsNow()): string | null {
  return run.rebased ? w.histRebased : null;
}

/** "4 rounds · threat 28 / 33 · Score 41 · Reward: Mendor · played 42 min · continued after an update": how a run went, or null when the store knew none of it. */
export function runDetail(run: RunRecord, nameOf: (code: string) => string, w: Words = wordsNow()): string | null {
  const parts = [courseWords(run, w), scoreWords(run, nameOf, w), playtimeWords(run, w), rebasedWords(run, w)].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** The one line the screen reader gets for a run. */
export function runLabel(run: RunRecord, scenario: string, nameOf: (code: string) => string, w: Words = wordsNow()): string {
  return [scenario, resultWords(run, w), runDate(run, w), seatsWords(run, nameOf, w), courseWords(run, w), scoreWords(run, nameOf, w), playtimeSpoken(run, w), rebasedWords(run, w)].filter((part) => part != null).join(", ");
}

/** The one line an empty library says. */
export function emptyWords(kind: RunRecord["kind"], w: Words = wordsNow()): string {
  return kind === "campaign" ? w.histEmptyCampaign : w.histEmptyGame;
}

/**
 * What tells two playthroughs of one campaign apart in History: "Two-handed · started 24 Oct · 3 of 6 completed" (the wording of the
 * campaign setup's carry-over row). The start is the earliest time any of its runs knows; progress only while the playthrough exists.
 */
export function playthroughWords(seats: string, startedAt: number | null, progress: { done: number; total: number } | null, w: Words = wordsNow()): string {
  const date = startedAt == null ? null : new Date(startedAt).toLocaleDateString(w.dateLocale, { day: "numeric", month: "short" });
  return [seats, date ? w.histStarted({ date }) : null, progress && progress.total > 0 ? w.histProgress({ done: progress.done, total: progress.total }) : null].filter((part) => part != null).join(" · ");
}
