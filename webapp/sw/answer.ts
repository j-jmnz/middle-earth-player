// An answer from a cache. A page isolated with COOP and COEP (expo-sqlite's synchronous calls need SharedArrayBuffer) stays isolated only if every response it takes carries the
// headers of `_headers`, so a stored file is answered with them added to its own type; a stored response's other headers (an encoding, a length, a validator) belong to the
// network's answer and are left out. A file is held whole, so a `Range` request is answered from it with a 206.
import { parseRange } from "./range.ts";

export type SiteHeaders = readonly (readonly [name: string, value: string])[];

/** The headers of a stored file's answer: its type, the site's headers, and that parts of it can be asked for. */
function answerHeaders(stored: Response, blob: Blob, site: SiteHeaders): Headers {
  const headers = new Headers();
  headers.set("content-type", stored.headers.get("content-type") || blob.type || "application/octet-stream");
  for (const [name, value] of site) headers.set(name, value);
  headers.set("accept-ranges", "bytes");
  return headers;
}

/** The answer to `request` from a stored response: the whole file, a 206 for a range, a 416 for a range past the end; `status` replaces 200 (the not-found page's 404). */
export async function answer(stored: Response, request: Request, site: SiteHeaders, status = 200): Promise<Response> {
  const blob = await stored.blob();
  const headers = answerHeaders(stored, blob, site);
  const range = parseRange(request.headers.get("range"), blob.size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${blob.size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === null || status !== 200) return new Response(blob, { status, headers });
  headers.set("content-range", `bytes ${range.start}-${range.end}/${blob.size}`);
  return new Response(blob.slice(range.start, range.end + 1), { status: 206, headers });
}

/** What a stored file keeps of the network's answer: its body and its type, and the build's hash of it when it is a shell file. */
export function stored(body: Blob, contentType: string | null, hash?: string): Response {
  const headers = new Headers();
  if (contentType) headers.set("content-type", contentType);
  if (hash) headers.set(HASH_HEADER, hash);
  return new Response(body, { headers });
}

/** The header that holds a shell file's build hash in the cache, so a new version reuses a file that did not change. */
export const HASH_HEADER = "x-mep-hash";
