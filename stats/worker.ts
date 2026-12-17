// The stats server: a Cloudflare Worker at stats.ringsplayer.app (docs/architecture.md, Statistics) that takes anonymous counts and game rows and answers the community totals. It is called by the app and
// nowhere else. D1 holds a game under the hash of its random report key and counters for the signal; it stores no account, no device and no address, sets no cookie and keeps no request log (wrangler.toml). The
// account server (and later the multiplayer server) store verified rows through the `Ingest` entrypoint, and the account server reads the owner's statistics through it (owner-read.ts); no route reaches it. A Worker module exports its handlers and nothing else, so each route is in its own file.
import { originAllowed, preflight, withCors } from "./cors.ts";
import type { Context, Env } from "./env.ts";
import { fail } from "./http.ts";
import { postReport } from "./routes-report.ts";
import { postSignal } from "./routes-signal.ts";
import { getTotals } from "./routes-totals.ts";
import { runTotals } from "./totals-job.ts";

export { Ingest } from "./ingest.ts";

type Handler = (env: Env, request: Request, now: number) => Promise<Response>;

/** The routes by path, each with the handler of its method. */
const API: Record<string, Partial<Record<string, Handler>>> = {
  "/report": { POST: postReport },
  "/signal": { POST: postSignal },
  "/totals": { GET: (env, request) => getTotals(env, request) },
};

async function route(env: Env, request: Request, url: URL, now: number): Promise<Response> {
  const methods = Object.prototype.hasOwnProperty.call(API, url.pathname) ? API[url.pathname] : undefined;
  if (!methods) return fail(404, "not_found", "No such route");
  const handler = Object.prototype.hasOwnProperty.call(methods, request.method) ? methods[request.method] : undefined;
  if (handler) return handler(env, request, now);
  const allowed = Object.keys(methods).join(", ");
  const response = fail(405, "method_not_allowed", `Use ${allowed}`);
  response.headers.set("allow", allowed);
  return response;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return preflight(env, request);
    if (!originAllowed(env, request)) return fail(403, "forbidden", "This origin may not use the stats server");
    try {
      return withCors(env, request, await route(env, request, url, Date.now()));
    } catch {
      // The cause is not logged (no request logs): a client gets a plain failure and tries again.
      return withCors(env, request, fail(500, "internal", "The stats server failed: try again"));
    }
  },

  /** The daily run (wrangler.toml, `triggers`): writes the totals document. */
  async scheduled(_event: unknown, env: Env, context: Context): Promise<void> {
    context.waitUntil(runTotals(env.DB, Date.now()));
  },
};
