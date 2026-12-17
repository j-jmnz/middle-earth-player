// The words of the player's own connection and of the other player's presence (docs/design-system.md, Online play; docs/architecture.md, Online session, The connection and presence). Plain functions of their inputs, so a test reads
// each one. The time of a day is `dayLabel` (../when.ts).
import { dayLabel } from "../when";
import { wordsNow, type Words } from "../../../ui/words";

/** The banner's last sentence: when the app tries again (whole seconds, null when it does not know), or that it is trying now. */
export function retryWords(seconds: number | null, w: Words = wordsNow()): string {
  if (seconds === null || seconds <= 0) return w.onCoRetryNow;
  return w.onCoRetryIn({ seconds });
}

/** The banner's line. */
export const bannerLine = (seconds: number | null, w: Words = wordsNow()): string => `${w.onCoBannerLost} ${w.onCoBannerSaved} ${retryWords(seconds, w)}`;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long a seat has been away, in the unit a line reads best: `now` under a minute (or with no time), then minutes, hours and, from a day on, the day it left. */
export type AwaySpan = { unit: "now" } | { unit: "min" | "hour"; n: number } | { unit: "day"; at: number };

export function awaySpan(awaySince: number | null, now: number): AwaySpan {
  if (awaySince === null) return { unit: "now" };
  const gone = now - awaySince;
  if (gone >= DAY) return { unit: "day", at: awaySince };
  if (gone >= HOUR) return { unit: "hour", n: Math.floor(gone / HOUR) };
  if (gone >= MINUTE) return { unit: "min", n: Math.floor(gone / MINUTE) };
  return { unit: "now" };
}

/** The short state the other player's name carries to a screen reader ("away 4 min", "away since 15 December"). */
export function awayShort(span: AwaySpan, now: number, w: Words = wordsNow()): string {
  switch (span.unit) {
    case "now":
      return w.onCoAwayShortNow;
    case "min":
      return w.onCoAwayShortMin({ n: span.n });
    case "hour":
      return w.onCoAwayShortHour({ n: span.n });
    case "day":
      return w.onCoAwayShortDay({ date: dayLabel(span.at, now, false, w) });
  }
}

/** The quiet line under the top bar while the other player's seat has no connection. */
export function awayLong(name: string, span: AwaySpan, now: number, w: Words = wordsNow()): string {
  switch (span.unit) {
    case "now":
      return w.onCoAwayLongNow({ name });
    case "min":
      return w.onCoAwayLongMin({ name, n: span.n });
    case "hour":
      return w.onCoAwayLongHour({ name, n: span.n });
    case "day":
      return w.onCoAwayLongDay({ name, date: dayLabel(span.at, now, false, w) });
  }
}

/** The dock's note while the player waits for a player who is away: the seat stays and the game goes on. */
export const awayNote = (name: string, w: Words = wordsNow()): string => w.onCoAwayNote({ name });

/** What a screen reader hears of the other player's segment of the turn mark when the player is away. */
export const turnOtherAwayLabel = (other: string, lit: boolean, short: string, w: Words = wordsNow()): string => w.onCoTurnOtherAwayLabel({ other, lit, short });
