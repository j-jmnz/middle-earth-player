// `GET /totals`: the document the daily job wrote (totals-job.ts), as it is. The app reads it on a tap. The document changes once a day, so the answer may be reused for TOTALS_MAX_AGE, and it carries the time it
// was made as its ETag: a request that names it gets 304 and no body. The device counts are in it (`devices`); the counts by app version are the owner's, read with `pnpm stats counts`.
import type { Env } from "./env.ts";
import { BASE_HEADERS, fail } from "./http.ts";
import { TOTALS_MAX_AGE } from "./limits.ts";
import { readTotals } from "./store.ts";

/** Whether `If-None-Match` names `etag`: `*`, or one tag of its list, compared weakly (RFC 9110), since Cloudflare makes an ETag weak when it compresses the answer. */
export function namesTag(header: string | null, etag: string): boolean {
  if (header === null) return false;
  const tags = header.split(",").map((tag) => tag.trim().replace(/^W\//, ""));
  return tags.includes("*") || tags.includes(etag);
}

export async function getTotals(env: Env, request: Request): Promise<Response> {
  const held = await readTotals(env.DB);
  if (held === null) return fail(503, "not_ready", "The totals are not made yet");
  const etag = `"${held.madeAt}"`;
  const headers = { ...BASE_HEADERS, "cache-control": `public, max-age=${TOTALS_MAX_AGE}`, etag };
  if (namesTag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });
  return new Response(held.body, { status: 200, headers: { ...headers, "content-type": "application/json" } });
}
