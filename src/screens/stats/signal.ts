// The count signal (docs/architecture.md, Statistics; docs/plans/anonymous-statistics.md, What a count signal holds): at most once a day, by the device's UTC date, four flags worked out from the last day the device
// remembers it sent one, the kind of app and its version, and nothing else. A signed-out device never sends before the first-open sheet was shown, unless it sent while signed in earlier. A request that does not
// pass leaves the record as it was, so the next launch tries again.
import { weekOf } from "../../../stats/period.ts";
import { postSignal, type SendResult, type SignalBody } from "./api";
import type { StatsRecord } from "./record";

/** What a run did, for the tests; the app reads none of it. */
export type SignalOutcome = "off" | "waiting" | "today" | "sent" | "failed";

/** The UTC date of `ms`, `YYYY-MM-DD`. */
export const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** The flags for `now` given the last day a signal went: a first of the day, the ISO week (the server's rule, stats/period.ts), the month, and ever. A device that never sent is a first of all four. */
export function flagsFor(lastDay: string | null, now: number): Pick<SignalBody, "firstToday" | "firstThisWeek" | "firstThisMonth" | "firstEver"> {
  const today = utcDay(now);
  if (lastDay === null) return { firstToday: true, firstThisWeek: true, firstThisMonth: true, firstEver: true };
  return { firstToday: lastDay !== today, firstThisWeek: weekOf(Date.parse(lastDay)) !== weekOf(now), firstThisMonth: lastDay.slice(0, 7) !== today.slice(0, 7), firstEver: false };
}

/** Whether the signal may go: the switch is on, and a signed-out device was told (the sheet was shown) or already sent one while signed in. */
export function signalMayGo(record: StatsRecord, signedIn: boolean): boolean {
  return record.signal && (signedIn || record.shown || record.lastDay !== null);
}

export type SignalIo = {
  record(): StatsRecord;
  signedIn(): Promise<boolean>;
  keep(lastDay: string): void;
  now(): number;
  client: SignalBody["client"];
  version: string;
  send?: (body: SignalBody) => Promise<SendResult>;
};

/** One count signal, if it is due. Never throws; a failed request leaves the record unchanged. */
export async function sendSignal(io: SignalIo): Promise<SignalOutcome> {
  const record = io.record();
  if (!record.signal) return "off";
  if (!signalMayGo(record, await io.signedIn())) return "waiting";
  const now = io.now();
  const today = utcDay(now);
  if (record.lastDay === today) return "today";
  const body: SignalBody = { ...flagsFor(record.lastDay, now), client: io.client, version: io.version };
  const result = await (io.send ?? postSignal)(body);
  if (result !== "ok") return "failed";
  io.keep(today);
  return "sent";
}
