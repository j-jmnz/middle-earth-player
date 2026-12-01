// Which page answers a navigation, as Cloudflare's `auto-trailing-slash` and the Worker (webapp/worker.ts) answer it when the network is there: a path that names a page is that
// page, a path with a parameter is the page of its route, and anything else is the not-found page with a 404. Pure, so a test reads every case.
import { matchRoute } from "../routes.ts";
import { keyOf } from "./kinds.ts";

// Pages are named by their key (keyOf): the path in the export, each segment encoded, which is how the shell cache stores them.
export const NOT_FOUND_KEY = keyOf("+not-found.html") ?? "";

export type PageAnswer = { page: string; status: 200 | 404 };

/** The files `/a/b` and `/a/b/` may be: `/a/b` is `a/b.html` or `a/b/index.html`, `/a/b/` the other way round, and `/` is `index.html`. */
function candidates(pathname: string, key: string): string[] {
  if (key === "") return ["index.html"];
  const slash = pathname.endsWith("/");
  const file = `${key}.html`;
  const index = `${key}/index.html`;
  return slash ? [index, file] : [file, index];
}

/**
 * The page's key for a navigation to `pathname`. `pages` is the key of every HTML file of the shell, `dynamic` the export's pages with a parameter, by path (as webapp/routes.ts reads them).
 */
export function pageFor(pathname: string, pages: ReadonlySet<string>, dynamic: readonly string[]): PageAnswer {
  const key = keyOf(pathname);
  if (key === null) return { page: NOT_FOUND_KEY, status: 404 };
  for (const candidate of candidates(pathname, key)) if (pages.has(candidate)) return { page: candidate, status: 200 };
  if (pages.has(key)) return { page: key, status: 200 };
  const route = matchRoute(pathname, dynamic);
  return route ? { page: keyOf(route) ?? NOT_FOUND_KEY, status: 200 } : { page: NOT_FOUND_KEY, status: 404 };
}
