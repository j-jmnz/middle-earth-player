// The web app's Worker (docs/architecture.md, Web app). Cloudflare answers a request that names a file of the export from the static assets, with the
// headers of `_headers`, and never runs this code. It runs for the rest: a route with a parameter gets its page, and any other path the app's not-found page.
// A Worker module exports its handlers and nothing else, so the path is in routes.ts. A file over the asset limit is no asset: its path comes here too, and big-files.ts answers it from R2.
import { BIG_FILES_PATH, bigFileResponse, findBigFile, parseBigFileList, type BigBucket, type BigFileList } from "./big-files.ts";
import { languageResponse } from "./language.ts";
import { fanMadeHash, fanMadeResponse, type FanBucket } from "./fan-made.ts";
import { assetPath, matchRoute, PAGE_CACHE, ROUTES_PATH } from "./routes.ts";

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** The site's R2 bucket of the files over the asset limit (webapp/wrangler.toml, `r2_buckets`). */
  BIG_FILES: BigBucket;
  /** The R2 bucket of the fan-made pictures, by SHA-256 (webapp/fan-made.ts). Its name is FAN_MADE_BINDING (webapp/fan-made.ts). Absent from a deploy whose build lists no fan-made picture (scripts/webapp/deploy-config.ts): the route then answers 404. */
  FAN_MADE?: FanBucket;
  /** The private R2 bucket of the Spanish and German pictures, as `<code>/<sha256>` (webapp/language.ts). Absent from a deploy whose build lists none (scripts/webapp/deploy-config.ts): the route then answers 404. */
  LANGUAGE_PICTURES?: FanBucket;
}

// One read of each list for each isolate (a deploy starts new isolates, so a list is never older than the assets beside it), kept for the assets binding it was read through. A read
// that failed is tried again by the next request.
type Lists = { pages: Promise<string[]> | null; big: Promise<BigFileList> | null };
const lists = new WeakMap<object, Lists>();

async function loadPages(env: Env, origin: string): Promise<string[]> {
  const response = await env.ASSETS.fetch(new Request(new URL(ROUTES_PATH, origin)));
  if (!response.ok) throw new Error(`${ROUTES_PATH}: ${response.status}`);
  return (await response.json()) as string[];
}

async function loadBigFiles(env: Env, origin: string): Promise<BigFileList> {
  const response = await env.ASSETS.fetch(new Request(new URL(BIG_FILES_PATH, origin)));
  if (!response.ok) throw new Error(`${BIG_FILES_PATH}: ${response.status}`);
  const list = parseBigFileList(await response.json());
  if (!list) throw new Error(`${BIG_FILES_PATH} is not a list of this version`);
  return list;
}

async function once<K extends keyof Lists>(env: Env, key: K, load: () => NonNullable<Lists[K]>): Promise<Awaited<NonNullable<Lists[K]>>> {
  let held = lists.get(env.ASSETS);
  if (!held) {
    held = { pages: null, big: null };
    lists.set(env.ASSETS, held);
  }
  held[key] ??= load() as Lists[K];
  try {
    return (await held[key]) as Awaited<NonNullable<Lists[K]>>;
  } catch (error) {
    held[key] = null;
    throw error;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    const bigList = await once(env, "big", () => loadBigFiles(env, url.origin));
    const file = findBigFile(url.pathname, bigList);
    if (file) return bigFileResponse(request, file, bigList, env.BIG_FILES);
    // A fan-made picture is asked at `/fan-made/<sha256>` and answered from its bucket with the same headers (fan-made.ts). The request is not logged and its answer holds no cookie.
    const picture = fanMadeHash(url.pathname);
    if (picture !== null) return fanMadeResponse(request, picture, bigList.headers, env.FAN_MADE);
    // A Spanish or German picture is asked at `/pictures/<es|de>/<sha256>` and answered the same way from its own bucket; any other path under `/pictures/` is a 404 (language.ts).
    const language = await languageResponse(request, url.pathname, bigList.headers, env.LANGUAGE_PICTURES);
    if (language) return language;
    const list = await once(env, "pages", () => loadPages(env, url.origin));
    const page = matchRoute(url.pathname, list);
    // A route's page is answered as the asset server answers it, headers and status: the isolation pair and the CSP of `_headers`, and a 304 when the browser
    // already holds the page (a reload asks with If-None-Match).
    if (page) return env.ASSETS.fetch(new Request(new URL(assetPath(page), url.origin), { method: request.method, headers: request.headers }));
    // The not-found page is asked for whole, with none of the request's conditions, so its body always goes with the 404. It is a page, so it carries a page's Cache-Control (PAGE_CACHE).
    const missing = await env.ASSETS.fetch(new Request(new URL(assetPath("+not-found.html"), url.origin), { method: request.method }));
    const headers = new Headers(missing.headers);
    headers.set("cache-control", PAGE_CACHE);
    return new Response(missing.body, { status: 404, headers });
  },
};
