// The files over Cloudflare's asset limit (docs/architecture.md, Web app). `pnpm webapp build` leaves each out of the upload and lists it in `_expo/big-files.json` (path, size, SHA-256,
// type) with the headers every response of the site carries; `pnpm webapp deploy` puts each in the site's R2 bucket under its SHA-256. The Worker (worker.ts) answers such a path from
// the bucket on the same origin: GET and HEAD, a `Range` as a 206, an ETag and a 304. Static assets get their headers from `_headers` and a Worker response gets none, so the list carries
// them: one definition (scripts/webapp/site.ts, SITE_HEADERS) for `_headers`, the service worker and this. Pure over its arguments, so big-files.test.ts runs it.
import { keyOf } from "./sw/kinds.ts";
import { parseRange } from "./sw/range.ts";

/** The name of the R2 binding in `wrangler.toml` and in the Worker's environment. */
export const BIG_FILES_BINDING = "BIG_FILES";

/** Where `pnpm webapp build` writes the list, beside the list of dynamic pages. */
export const BIG_FILES_PATH = "/_expo/big-files.json";

export type BigFile = { path: string; size: number; sha256: string; type: string };
export type BigFileList = { version: 1; headers: [name: string, value: string][]; files: BigFile[] };

/** The bucket key of a file: its SHA-256 in lower-case hex, so a file is stored once however many releases carry it, and a changed file is a new object. */
export const bigKey = (file: Pick<BigFile, "sha256">): string => file.sha256;

/** The part of an R2 bucket the Worker uses: an object's body, whole or a range of it, or null when there is none. */
export type BigBucket = { get(key: string, options?: { range: { offset: number; length: number } }): Promise<{ body: ReadableStream } | null> };

/** The list as the Worker reads it, or null when it is not a list of this version. */
export function parseBigFileList(value: unknown): BigFileList | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as { version?: unknown; headers?: unknown; files?: unknown };
  if (row.version !== 1 || !Array.isArray(row.headers) || !Array.isArray(row.files)) return null;
  const headers: [string, string][] = [];
  for (const entry of row.headers as unknown[]) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string" || typeof entry[1] !== "string") return null;
    headers.push([entry[0], entry[1]]);
  }
  const files: BigFile[] = [];
  for (const entry of row.files as unknown[]) {
    const file = entry as Partial<BigFile> | null;
    if (!file || typeof file.path !== "string" || typeof file.type !== "string" || typeof file.size !== "number" || typeof file.sha256 !== "string") return null;
    if (!/^[0-9a-f]{64}$/.test(file.sha256) || !Number.isInteger(file.size) || file.size < 0) return null;
    files.push({ path: file.path, size: file.size, sha256: file.sha256, type: file.type });
  }
  return { version: 1, headers, files };
}

// The lists' paths as keys, once for each list (the Worker keeps a list for its isolate's life).
const keyed = new WeakMap<BigFileList, Map<string, BigFile>>();

/** The big file a request path names, or null. A path is compared the way the service worker keys one: each segment decoded, then encoded again. */
export function findBigFile(pathname: string, list: BigFileList): BigFile | null {
  let index = keyed.get(list);
  if (!index) {
    index = new Map(list.files.map((file) => [keyOf(`/${file.path}`) ?? file.path, file]));
    keyed.set(list, index);
  }
  const key = keyOf(pathname);
  return key === null ? null : (index.get(key) ?? null);
}

/** A hashed file never changes under its name: the export's hashed folders (`_headers` says the same) keep for good, any other path is asked about on every load. */
export function cacheControlOf(path: string): string {
  return path.startsWith("assets/") || path.startsWith("_expo/static/") ? "public, max-age=31536000, immutable" : "no-cache";
}

const etagOf = (file: BigFile) => `"${file.sha256}"`;

/** Whether an If-None-Match header names this ETag (a weak form counts, as the comparison for a GET does) or is `*`. */
export function etagMatches(header: string | null, etag: string): boolean {
  if (header === null) return false;
  return header.split(",").some((entry) => {
    const tag = entry.trim().replace(/^W\//, "");
    return tag === "*" || tag === etag;
  });
}

/** The answer to a GET or HEAD for `file` from the bucket: the whole file, a 206 for a range, a 416 past the end, a 304 for a browser that holds it, a 404 when the bucket has no such object. */
export async function bigFileResponse(request: Request, file: BigFile, list: BigFileList, bucket: BigBucket): Promise<Response> {
  const headers = new Headers();
  for (const [name, value] of list.headers) headers.set(name, value);
  headers.set("content-type", file.type);
  headers.set("accept-ranges", "bytes");
  headers.set("etag", etagOf(file));
  headers.set("cache-control", cacheControlOf(file.path));
  if (etagMatches(request.headers.get("if-none-match"), etagOf(file))) return new Response(null, { status: 304, headers });
  // A range is honoured only when the browser's copy is the one asked about (If-Range names an ETag): otherwise it wants the whole file.
  const ifRange = request.headers.get("if-range");
  const range = ifRange !== null && ifRange !== etagOf(file) ? null : parseRange(request.headers.get("range"), file.size);
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${file.size}`);
    return new Response(null, { status: 416, headers });
  }
  const length = range ? range.end - range.start + 1 : file.size;
  headers.set("content-length", String(length));
  if (range) headers.set("content-range", `bytes ${range.start}-${range.end}/${file.size}`);
  const status = range ? 206 : 200;
  // HEAD is answered from the list: no read of the bucket.
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const object = await bucket.get(bigKey(file), range ? { range: { offset: range.start, length } } : undefined);
  if (!object) return new Response("Not found", { status: 404, headers: new Headers(list.headers) });
  return new Response(object.body, { status, headers });
}
