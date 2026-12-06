// The fan-made pictures (docs/architecture.md, Web app, Which pictures). A card with an origin is in no bundle; its picture is a file of its publisher's own R2 bucket (`FAN_MADE`,
// webapp/wrangler.toml), stored under its SHA-256 by `pnpm webapp fan-made push` and answered by worker.ts on the site's own origin at `/fan-made/<sha256>`, as the big files are
// (big-files.ts). A change of a publisher's pictures, or a withdrawn permission, is a change of the bucket and needs no release. The path is the whole name of a picture and the
// bucket's key is the same hash. Pure over its arguments, so fan-made.test.ts runs it.
import { etagMatches } from "./big-files.ts";
import { FAN_MADE_FOLDER } from "./sw/kinds.ts";

/** The name of the R2 binding in `wrangler.toml` and in the Worker's environment. */
export const FAN_MADE_BINDING = "FAN_MADE";

/** The part of an R2 bucket the Worker uses: an object's body and its stored type, or null when there is none. */
export type FanBucket = { get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null> };

/** The path a picture is asked at, with a leading slash. */
export const fanMadePath = (sha256: string): string => `/${FAN_MADE_FOLDER}${sha256}`;

/** The SHA-256 a request path names, or null when it is no fan-made picture's path. */
export function fanMadeHash(pathname: string): string | null {
  return new RegExp(`^/${FAN_MADE_FOLDER}([0-9a-f]{64})$`).exec(pathname)?.[1] ?? null;
}

/** A picture never changes under its hash, so a browser keeps it for good; a miss is asked about again, so a picture added to the bucket later is found. */
export const FAN_MADE_CACHE = "public, max-age=31536000, immutable";

function notFound(headers: Headers): Response {
  headers.set("cache-control", "no-store");
  return new Response("Not found", { status: 404, headers });
}

/**
 * The answer to a GET or HEAD for the picture `sha256`: the bucket's object with the site's headers (`siteHeaders`, the list of big files carries them), an ETag that is the hash and a 304 for
 * a browser that holds it; a 404 with the site's headers and no stored copy when the bucket has no such object (a withdrawn picture, or one not pushed yet) or no bucket is bound. Nothing is logged.
 */
export async function fanMadeResponse(request: Request, sha256: string, siteHeaders: readonly (readonly [string, string])[], bucket: FanBucket | undefined): Promise<Response> {
  const headers = new Headers();
  for (const [name, value] of siteHeaders) headers.set(name, value);
  // A deploy whose build lists no fan-made picture has no bucket bound: every hash is a miss.
  if (!bucket) return notFound(headers);
  const etag = `"${sha256}"`;
  if (etagMatches(request.headers.get("if-none-match"), etag)) {
    headers.set("etag", etag);
    headers.set("cache-control", FAN_MADE_CACHE);
    return new Response(null, { status: 304, headers });
  }
  const object = await bucket.get(sha256);
  if (!object) return notFound(headers);
  headers.set("content-type", object.httpMetadata?.contentType ?? "application/octet-stream");
  headers.set("etag", etag);
  headers.set("cache-control", FAN_MADE_CACHE);
  return new Response(request.method === "HEAD" ? null : object.body, { status: 200, headers });
}
