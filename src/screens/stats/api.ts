// The calls to the stats server (docs/architecture.md, Statistics; stats/ is the other half): the count signal and a report of finished games, each with a time limit that covers the answer. A call sends no cookie,
// no credential and no header of its own. It returns what the status says and never throws: the caller leaves everything as it was unless the answer is "ok". `GET /totals` is the Profile's call (totals.ts).
import type { Totals } from "../../../stats/totals-types.ts";
import { STATS_HOST } from "./host";
import { REQUEST_TIMEOUT_MS } from "./timing";
import { readTotals } from "./totals-schema";

/** `ok`: the server took it (a 2xx). `refused`: the server will never take this body (a 400 or 413), so it is not sent again. `failed`: no network, a timeout, a rate limit or a server error: the next try may pass. */
export type SendResult = "ok" | "refused" | "failed";

/** The part of `fetch` the calls use, so a test passes its own. */
export type StatsFetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ status: number }>;

const platformFetch: StatsFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

type Call = { route: string; json: unknown };

async function send(call: Call, fetcher: StatsFetch): Promise<SendResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const { status } = await fetcher(`${STATS_HOST}${call.route}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(call.json), signal: controller.signal });
    if (status >= 200 && status < 300) return "ok";
    return status === 400 || status === 413 ? "refused" : "failed";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

export type SignalBody = { firstToday: boolean; firstThisWeek: boolean; firstThisMonth: boolean; firstEver: boolean; client: "phone" | "web" | "desktop"; version: string };

/** `POST /signal`: the four flags, the kind of app and its version, and nothing else. */
export const postSignal = (body: SignalBody, fetcher: StatsFetch = platformFetch): Promise<SendResult> => send({ route: "/signal", json: body }, fetcher);

/** `POST /report`: a batch of game rows (stats/report-schema.ts). */
export const postReport = (rows: readonly unknown[], fetcher: StatsFetch = platformFetch): Promise<SendResult> => send({ route: "/report", json: { rows } }, fetcher);

/** The part of `fetch` the totals' call uses. */
export type TotalsFetch = (url: string, init: { method: string; headers: Record<string, string>; signal: AbortSignal }) => Promise<{ status: number; json(): Promise<unknown> }>;

const TOTALS_CALL = { route: "/totals" };

const platformGet: TotalsFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

/** `GET /totals`: the community totals, or null on any failure (no network, a timeout, a status that is not 2xx, a body that is not a document of version 1). It sends no body, cookie or credential, and never throws. */
export async function getTotals(fetcher: TotalsFetch = platformGet): Promise<Totals | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const answer = await fetcher(`${STATS_HOST}${TOTALS_CALL.route}`, { method: "GET", headers: { accept: "application/json" }, signal: controller.signal });
    if (answer.status < 200 || answer.status >= 300) return null;
    return readTotals(await answer.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
