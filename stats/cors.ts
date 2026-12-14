// Which browser pages may call the API: the web app's origin (a Worker variable) and the desktop app's. The phone sends no Origin and is allowed. A request from any other origin is refused before it
// reaches a route (the same rule as accounts/cors.ts). No credentials mode: there is no token and no cookie.
import { DESKTOP_ORIGIN, type Env } from "./env.ts";

const METHODS = "GET, POST, OPTIONS";
const HEADERS = "content-type";
const MAX_AGE = "600";

/** The origins CORS allows. A variable that is not an origin (a path, a wildcard) allows none but the desktop's. */
export function allowedOrigins(env: Env): string[] {
  try {
    const url = new URL(env.WEB_ORIGIN);
    return url.origin === env.WEB_ORIGIN && url.protocol === "https:" ? [url.origin, DESKTOP_ORIGIN] : [DESKTOP_ORIGIN];
  } catch {
    return [DESKTOP_ORIGIN];
  }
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

/** `response` with the CORS headers of an allowed origin. */
export function withCors(env: Env, request: Request, response: Response): Response {
  const origin = request.headers.get("origin");
  const headers = new Headers(response.headers);
  headers.append("vary", "origin");
  if (origin && allowedOrigins(env).includes(origin)) headers.set("access-control-allow-origin", origin);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
