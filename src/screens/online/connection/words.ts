// The words of the player's own connection and of the other player's presence (docs/design-system.md, Online play; docs/architecture.md, Online session, The connection and presence). Plain functions of their inputs, so a test reads
// each one. The time of a day is `dayLabel` (../when.ts).
import { dayLabel } from "../when";

/** The banner above the top bar while the player's own connection is down. */
export const BANNER_LOST = "No connection to the table.";
export const BANNER_SAVED = "Your game is saved.";
export const TRY_NOW = "Try now";
/** Said once about the connection that came back, for a few seconds. */
export const BACK_LINE = "The connection is back.";
/** The line over the dock's dimmed buttons while the connection is down. */
export const NOT_SENT = "Not sent while there is no connection.";

/** The banner's last sentence: when the app tries again (whole seconds, null when it does not know), or that it is trying now. */
export function retryWords(seconds: number | null): string {
  if (seconds === null || seconds <= 0) return "The app is trying again.";
  return `The app tries again in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`;
}

/** The banner's line. */
export const bannerLine = (seconds: number | null): string => `${BANNER_LOST} ${BANNER_SAVED} ${retryWords(seconds)}`;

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
export function awayShort(span: AwaySpan, now: number): string {
  switch (span.unit) {
    case "now":
      return "away";
    case "min":
      return `away ${span.n} min`;
    case "hour":
      return `away ${span.n} h`;
    case "day":
      return `away since ${dayLabel(span.at, now)}`;
  }
}

/** The quiet line under the top bar while the other player's seat has no connection. */
export function awayLong(name: string, span: AwaySpan, now: number): string {
  switch (span.unit) {
    case "now":
      return `${name} is away.`;
    case "min":
      return `${name} has been away for ${span.n} min.`;
    case "hour":
      return `${name} has been away for ${span.n} h.`;
    case "day":
      return `${name} has been away since ${dayLabel(span.at, now)}.`;
  }
}

/** The dock's note while the player waits for a player who is away: the seat stays and the game goes on. */
export const awayNote = (name: string): string => `${name} is away. The seat is kept, and the game goes on when ${name} comes back.`;

/** What a screen reader hears of the other player's segment of the turn mark when the player is away. */
export const turnOtherAwayLabel = (other: string, lit: boolean, short: string): string => (lit ? `${other}, deciding, ${short}` : `${other}, ${short}`);
