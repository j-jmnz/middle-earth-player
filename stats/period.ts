// The periods of a count signal (stats/routes-signal.ts): the server counts a first of each day, ISO week, month and "ever" by its own UTC clock, and the app works out which flags to send from the last day it sent one
// with the same week rule (src/screens/stats/signal.ts). This file imports no Worker module: `src/` may import it.

export const DAY_MS = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` of the UTC day of `ms`: the one place the app and the server cut a time into days. */
export const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** The ISO week of a UTC day as `YYYY-Www`: weeks begin on a Monday and belong to the year of their Thursday. */
export function weekOf(now: number): string {
  const at = new Date(now);
  const thursday = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  thursday.setUTCDate(thursday.getUTCDate() - ((thursday.getUTCDay() + 6) % 7) + 3);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}
