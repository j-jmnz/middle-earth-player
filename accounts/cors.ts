// Which browser pages may call the API: the web app's origin (a Worker variable) and the desktop app's. The phone sends no Origin and is allowed. A request from any other
// origin is refused before it reaches a route; the sign-in and callback routes are top-level navigations, which no origin list can cover, so they never read it.
import { DESKTOP_ORIGIN, type Env } from "./env.ts";

const METHODS = "GET, PUT, POST, DELETE, OPTIONS";
const HEADERS = "authorization, content-type";
/** The headers of a file answer that a page may read. */
const EXPOSED = "x-revision, x-changed-at, x-client, x-app-version";
const MAX_AGE = "600";

/** The origins CORS allows. A variable that is not an origin (a path, a wildcard) allows none. */
export function allowedOrigins(env: Env): string[] {
  let web: string | null = null;
  try {
    const url = new URL(env.WEB_ORIGIN);
    web = url.origin === env.WEB_ORIGIN && url.protocol === "https:" ? url.origin : null;
  } catch {
    web = null;
  }
  return web ? [web, DESKTOP_ORIGIN] : [DESKTOP_ORIGIN];
}

/** Whether the request may use the API: it names no origin (a phone, a tool), or an allowed one. */
export function originAllowed(env: Env, request: Request): boolean {
  const origin = request.headers.get("origin");
  return origin === null || allowedOrigins(env).includes(origin);
}

/** The answer to a preflight: 204 with the allowed methods and headers for an allowed origin, 403 for any other. */
export function preflight(env: Env, request: Request): Response {
  if (!originAllowed(env, request)) return new Response(null, { status: 403 });
  const headers = new Headers({ "access-control-allow-methods": METHODS, "access-control-allow-headers": HEADERS, "access-control-max-age": MAX_AGE, vary: "origin" });
  const origin = request.headers.get("origin");
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(null, { status: 204, headers });
}

/** `response` with the CORS headers of an allowed origin. No credentials mode: the token is a header, never a cookie. */
export function withCors(env: Env, request: Request, response: Response): Response {
  const origin = request.headers.get("origin");
  const headers = new Headers(response.headers);
  headers.append("vary", "origin");
  if (origin && allowedOrigins(env).includes(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-expose-headers", EXPOSED);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** The web app's origin when the variable is set to one (https, no path), else null. */
export function webOrigin(env: Env): string | null {
  const [web] = allowedOrigins(env);
  return web === DESKTOP_ORIGIN ? null : (web ?? null);
}
