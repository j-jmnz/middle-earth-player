// An answer from a cache. A page isolated with COOP and COEP (expo-sqlite's synchronous calls need SharedArrayBuffer) stays isolated only if every response it takes carries the
// headers of `_headers`, so a stored file is answered with them added to its own type; a stored response's other headers (an encoding, a length, a validator) belong to the
// network's answer and are left out. A file is held whole, so a `Range` request is answered from it with a 206.
//
// A shell file (a page, a script, the catalog) is answered with its bytes, read here. Given a Blob, WebKit reads it again by its blob URL after `respondWith`, and when that read
// does not find the data the page fails with "WebKitBlobResource error 1" (NotFoundError in BlobResourceHandleBase.h): Safari's "can't open the page" for a navigation (issue #392).
// A failure of the read here is the worker's, so readKept reads again and the network answers. A large file keeps its Blob: a booklet asked for by ranges is not read whole into memory.
import { parseRange } from "./range.ts";

export type SiteHeaders = readonly (readonly [name: string, value: string])[];

/** How an answer carries the stored body: the bytes (a shell file) or the stored Blob (a large file). */
export type Body = "bytes" | "blob";

/** The headers of a stored file's answer: its type, the site's headers, and that parts of it can be asked for. */
function answerHeaders(stored: Response, type: string, site: SiteHeaders): Headers {
  const headers = new Headers();
  headers.set("content-type", stored.headers.get("content-type") || type || "application/octet-stream");
  for (const [name, value] of site) headers.set(name, value);
  headers.set("accept-ranges", "bytes");
  return headers;
}

/** The stored body as `body` says, with its size and the Blob's own type. */
async function readBody(stored: Response, body: Body): Promise<{ data: Blob | ArrayBuffer; size: number; type: string }> {
  if (body === "blob") {
    const blob = await stored.blob();
    return { data: blob, size: blob.size, type: blob.type };
  }
  const bytes = await stored.arrayBuffer();
  return { data: bytes, size: bytes.byteLength, type: "" };
}

/**
 * The answer to `request` from a stored response: the whole file, a 206 for a range, a 416 for a range past the end; `status` replaces 200 (the not-found page's 404). `body` says
 * whether the answer carries the bytes, read before this returns, or the stored Blob.
 */
export async function answer(stored: Response, request: Request, site: SiteHeaders, body: Body, status = 200): Promise<Response> {
  const { data, size, type } = await readBody(stored, body);
  const headers = answerHeaders(stored, type, site);
  const range = parseRange(request.headers.get("range"), size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === null || status !== 200) return new Response(data, { status, headers });
  headers.set("content-range", `bytes ${range.start}-${range.end}/${size}`);
  return new Response(data.slice(range.start, range.end + 1), { status: 206, headers });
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
