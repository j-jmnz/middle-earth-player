// The owner's statistics page (docs/architecture.md, Statistics): `GET /owner/stats` sends the browser to Discord with a sealed owner state, and the Discord callback (routes-signin.ts, `callback`) hands a
// state of that kind here. The page shows the stats Worker's read (stats/owner-read.ts: the device counters by kind of app and version, the games by day with no floor, the totals) only when the Discord
// account that signed in is `OWNER_DISCORD_ID`; any other account gets a 403 page that names no one. Nothing is stored but the spent state: no session, no cookie, so each visit signs in with Discord
// again. The callback address is the sign-in's own, so the Discord application needs no other redirect.
import type { Call } from "./auth.ts";
import { seal } from "./encode.ts";
import type { Env } from "./env.ts";
import { redirect } from "./http.ts";
import { STATE_MS } from "./limits.ts";
import { errorPage, escapeHtml, ownerPage, PAGE_LINES } from "./pages.ts";
import { authorizeUrl, credentialsOf, exchange } from "./providers.ts";
import { openSealed, spendState } from "./store-pending.ts";
import type { OwnerCounter, OwnerStats } from "../stats/owner-types.ts";

const TAG = "owner";

/** Every part the page needs (Discord's client, the sealing key, the owner's id and the stats binding), or null while one is unset. */
function readyParts(env: Env): { credentials: NonNullable<ReturnType<typeof credentialsOf>>; grantKey: string; owner: string; stats: NonNullable<Env["STATS"]> } | null {
  const credentials = credentialsOf(env, "discord");
  if (!credentials || !env.GRANT_KEY || !env.OWNER_DISCORD_ID || !env.STATS) return null;
  return { credentials, grantKey: env.GRANT_KEY, owner: env.OWNER_DISCORD_ID, stats: env.STATS };
}

export async function ownerStart({ env, url, now }: Call): Promise<Response> {
  const parts = readyParts(env);
  if (!parts) return errorPage(503, PAGE_LINES.ownerUnavailable);
  const state = await seal(parts.grantKey, JSON.stringify({ t: TAG, e: now + STATE_MS }));
  return redirect(authorizeUrl("discord", parts.credentials.id, `${url.origin}/callback/discord`, state));
}

/** Whether `state` is an owner state sealed here that has not expired. */
export async function isOwnerState(env: Env, state: string, now: number): Promise<boolean> {
  if (!env.GRANT_KEY) return false;
  const facts = await openSealed(env.GRANT_KEY, state, TAG);
  return facts !== null && typeof facts["e"] === "number" && facts["e"] > now;
}

/** The Discord callback of an owner state: one exchange per state, then the page for the owner and a 403 page for anyone else. */
export async function ownerCallback({ env, url, now }: Call, state: string): Promise<Response> {
  const parts = readyParts(env);
  if (!parts) return errorPage(503, PAGE_LINES.ownerUnavailable);
  if (!(await spendState(env.DB, state, now))) return errorPage(400, PAGE_LINES.expired);
  const code = url.searchParams.get("code");
  if (url.searchParams.has("error") || !code) return errorPage(403, PAGE_LINES.ownerOnly);
  const identity = await exchange("discord", parts.credentials, code, `${url.origin}/callback/discord`, now);
  if (!identity || identity.providerId !== parts.owner) return errorPage(403, PAGE_LINES.ownerOnly);
  return ownerPage(statsHtml(await parts.stats.ownerStats()));
}

const n = (value: number): string => `<td class="n">${value}</td>`;
const td = (text: string): string => `<td>${escapeHtml(text)}</td>`;
const table = (head: string[], rows: string[]): string =>
  rows.length === 0 ? "<p>None yet.</p>" : `<table><thead><tr>${head.map((one) => `<th>${escapeHtml(one)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;

/** The counters of one period as one row per slot: the devices in all, then by kind of app (summed over versions). */
function periodTable(counters: readonly OwnerCounter[], period: OwnerCounter["period"], apps: readonly string[]): string {
  const slots = new Map<string, Map<string, number>>();
  for (const one of counters.filter((counter) => counter.period === period)) {
    const byApp = slots.get(one.slot) ?? new Map<string, number>();
    byApp.set(one.app, (byApp.get(one.app) ?? 0) + one.n);
    slots.set(one.slot, byApp);
  }
  const rows = [...slots].map(([slot, byApp]) => `<tr>${td(slot)}${n([...byApp.values()].reduce((sum, value) => sum + value, 0))}${apps.map((app) => n(byApp.get(app) ?? 0)).join("")}</tr>`);
  return table([period === "ever" ? "" : period, "devices", ...apps], rows);
}

/** The page's body: devices (ever by version, then by month, week and day), games by day and the totals' scenarios. */
export function statsHtml(stats: OwnerStats): string {
  const apps = [...new Set(stats.counters.map((one) => one.app))].sort();
  const ever = stats.counters.filter((one) => one.period === "ever");
  const versions = ever.map((one) => `<tr>${td(one.app)}${td(one.version)}${n(one.n)}</tr>`);
  const days = stats.days.map((one) => `<tr>${td(one.day)}${n(one.games)}${n(one.wins)}${n(one.verified)}</tr>`);
  const totals = stats.totals;
  const scenarios = (totals?.all.scenarios ?? [])
    .slice()
    .sort((a, b) => b.games - a.games)
    .map((one) => `<tr>${td(one.id)}${n(one.games)}${n(one.wins)}${td(one.lossCauses.map((cause) => `${cause.cause} ${cause.games}`).join(", "))}</tr>`);
  return [
    `<h1>Statistics</h1><p class="lead">Read ${escapeHtml(new Date(stats.readAt).toISOString())}. A device counts once a day, week, month and ever; a device with the signal off is not counted.</p>`,
    `<h2>Devices ever</h2>${periodTable(stats.counters, "ever", apps)}${table(["app", "version", "devices"], versions)}`,
    `<h2>Devices by month</h2>${periodTable(stats.counters, "month", apps)}`,
    `<h2>Devices by week</h2>${periodTable(stats.counters, "week", apps)}`,
    `<h2>Devices by day</h2>${periodTable(stats.counters, "day", apps)}`,
    `<h2>Games by day</h2>${table(["day", "games", "wins", "verified"], days)}`,
    totals
      ? `<h2>Totals</h2><p>Made ${escapeHtml(new Date(totals.madeAt).toISOString())}: ${totals.all.games} games, ${totals.all.wins} wins (${totals.verified.games} verified). Scenarios under the floor of ${totals.floor} games are not listed.</p>${table(["scenario", "games", "wins", "losses by cause"], scenarios)}`
      : "<h2>Totals</h2><p>The daily job has not run yet.</p>",
  ].join("");
}
