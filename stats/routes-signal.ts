// `POST /signal`: the count of devices in use (docs/plans/anonymous-statistics.md, What a count signal holds). `{ firstToday, firstThisWeek, firstThisMonth, firstEver, client, version }`: four flags from the last day the
// device remembers it sent one, the kind of app and its version. The server adds each true flag to the counter of the current day, week or month (the server's clock, UTC) or of "ever", for that kind of app and version.
// It stores no row for a device and no address or header. Weeks and months do not nest (a week can start in one month and end in the next), so a flag implies only the day: a first of the week or the month
// is also a first of the day, and a first ever is also a first of its month.
import type { Env } from "./env.ts";
import { fail, json, readJson } from "./http.ts";
import { MAX_SIGNAL_BYTES } from "./limits.ts";
import { dayOf, weekOf } from "./period.ts";
import { countStatement, type SignalPeriod } from "./store.ts";

export { weekOf };

export const CLIENTS = ["phone", "web", "desktop"] as const;
/** The app's own version: three numbers. */
const VERSION = /^\d{1,2}\.\d{1,3}\.\d{1,3}$/;

/** The slot of each period for the server's clock. */
export function slotsOf(now: number): Record<SignalPeriod, string> {
  const day = dayOf(now);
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
  // A first of the week or the month is a first of the day; a first ever is a first of its month. The week and the month do not nest: 2027-01-01 can be the first of its month and not of its ISO week.
  if ((ever && !month) || (month && !today) || (week && !today)) return fail(400, "bad_request", "A first of a week or month is also a first of the day, and a first ever of its month");
  const slots = slotsOf(now);
  const wanted: [boolean, SignalPeriod][] = [[today, "day"], [week, "week"], [month, "month"], [ever, "ever"]];
  const statements = wanted.filter(([on]) => on).map(([, period]) => countStatement(env.DB, period, slots[period], client, version));
  if (statements.length > 0) await env.DB.batch(statements);
  return json({ ok: true });
}
