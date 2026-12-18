// The owner's statistics page (docs/architecture.md, Statistics): `GET /owner/stats` sends the browser to Discord with a sealed owner state, and the Discord callback (routes-signin.ts, `callback`) hands a
// state of that kind here. The page shows the stats Worker's read (stats/owner-read.ts: the device counters by kind of app and version, the games themselves, the totals; owner-page.ts) only when the Discord
// account that signed in is `OWNER_DISCORD_ID`; any other account gets a 403 page that names no one. Nothing is stored but the spent state: no session, no cookie, so each visit signs in with Discord
// again. The callback address is the sign-in's own, so the Discord application needs no other redirect.
import type { Call } from "./auth.ts";
import { seal } from "./encode.ts";
import type { Env } from "./env.ts";
import { redirect } from "./http.ts";
import { STATE_MS } from "./limits.ts";
import { FEAT_NAMES, HERO_NAMES, PRINTED_NAMES, SCENARIO_NAMES } from "../discord/share-names.generated.ts";
import { ownerPage } from "./owner-page.ts";
import type { OwnerData } from "./owner-state.ts";
import { errorPage, PAGE_LINES } from "./pages.ts";
import { authorizeUrl, credentialsOf, exchange } from "./providers.ts";
import { openSealed, spendState } from "./store-pending.ts";
import type { OwnerStats } from "../stats/owner-types.ts";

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
  const stats = await parts.stats.ownerStats();
  return ownerPage({ stats, names: namesOf(stats) });
}

/** The names of the heroes, scenarios, feats and printed achievements the read names, so the page shows names, not ids (the bot's list, discord/share-names.generated.ts). */
export function namesOf(stats: OwnerStats): OwnerData["names"] {
  const heroes = new Set(stats.games.flatMap((game) => game.lineups.flatMap((lineup) => lineup.split(","))));
  const scenarios = new Set(stats.games.map((game) => game.scenario));
  const feats = new Set(stats.games.flatMap((game) => game.feats));
  const pick = (ids: Set<string>, name: (id: string) => string | undefined): Record<string, string> =>
    Object.fromEntries([...ids].flatMap((id) => {
      const found = name(id);
      return found === undefined ? [] : [[id, found]];
    }));
  return {
    heroes: pick(heroes, (code) => HERO_NAMES[code]?.[0]),
    scenarios: pick(scenarios, (id) => SCENARIO_NAMES[id]?.[0]),
    feats: pick(feats, (id) => FEAT_NAMES[id]?.[0] ?? PRINTED_NAMES[id]?.[0]),
  };
}
