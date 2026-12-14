// `POST /signal`: the count of devices in use (docs/plans/anonymous-statistics.md, What a count signal holds). `{ firstToday, firstThisWeek, firstThisMonth, firstEver, client, version }`: four flags from the last day the
// device remembers it sent one, the kind of app and its version. The server adds each true flag to the counter of the current day, week or month (the server's clock, UTC) or of "ever", for that kind of app and version.
// It stores no row for a device and no address or header. A flag that is true implies the ones before it (a first ever is also a first of its month).
import type { Env } from "./env.ts";
import { fail, json, readJson } from "./http.ts";
import { MAX_SIGNAL_BYTES } from "./limits.ts";
import { countStatement, type SignalPeriod } from "./store.ts";

export const CLIENTS = ["phone", "web", "desktop"] as const;
/** The app's own version: three numbers. */
const VERSION = /^\d{1,2}\.\d{1,3}\.\d{1,3}$/;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The ISO week of a UTC day as `YYYY-Www`: weeks begin on a Monday and belong to the year of their Thursday. */
export function weekOf(now: number): string {
  const at = new Date(now);
  const thursday = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  thursday.setUTCDate(thursday.getUTCDate() - ((thursday.getUTCDay() + 6) % 7) + 3);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** The slot of each period for the server's clock. */
export function slotsOf(now: number): Record<SignalPeriod, string> {
  const day = new Date(now).toISOString().slice(0, 10);
  return { day, week: weekOf(now), month: day.slice(0, 7), ever: "ever" };
}

export async function postSignal(env: Env, request: Request, now: number): Promise<Response> {
  const body = await readJson(request, MAX_SIGNAL_BYTES);
  if (body === "too_large") return fail(413, "too_large", "A signal is a few bytes");
  const shape = "Send { firstToday, firstThisWeek, firstThisMonth, firstEver, client, version }";
  if (typeof body !== "object" || body === null || Array.isArray(body)) return fail(400, "bad_request", shape);
  const given = body as Record<string, unknown>;
  const keys = ["firstToday", "firstThisWeek", "firstThisMonth", "firstEver", "client", "version"];
  const { firstToday, firstThisWeek, firstThisMonth, firstEver, client, version } = given;
  const flags = [firstToday, firstThisWeek, firstThisMonth, firstEver];
  if (Object.keys(given).some((key) => !keys.includes(key)) || !flags.every((flag) => typeof flag === "boolean")) return fail(400, "bad_request", shape);
  if (typeof client !== "string" || !(CLIENTS as readonly string[]).includes(client) || typeof version !== "string" || !VERSION.test(version)) return fail(400, "bad_request", shape);
  const [today, week, month, ever] = flags as [boolean, boolean, boolean, boolean];
  // The flags nest: a first ever is a first of its month, week and day.
  if ((ever && !month) || (month && !week) || (week && !today)) return fail(400, "bad_request", "A first of a longer period is also a first of each shorter one");
  const slots = slotsOf(now);
  const wanted: [boolean, SignalPeriod][] = [[today, "day"], [week, "week"], [month, "month"], [ever, "ever"]];
  const statements = wanted.filter(([on]) => on).map(([, period]) => countStatement(env.DB, period, slots[period], client, version));
  if (statements.length > 0) await env.DB.batch(statements);
  return json({ ok: true });
}
