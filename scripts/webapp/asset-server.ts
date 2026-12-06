// The web app's site on localhost the way Cloudflare serves it: a request that names a file of the export is answered from the files with the headers of `_headers` (headers-file.ts),
// as Workers static assets answer it (`html_handling = "auto-trailing-slash"`); any other request runs the real Worker (webapp/worker.ts) over the same files, so a route with
// a parameter and the 404 are the deploy's. A file named in `.assetsignore` (over Cloudflare's asset limit) is no asset: its path reaches the Worker, which answers it from a stand-in for the
// R2 bucket over the same files (stand-in-bucket.ts). `overlay` replaces or adds files at run time (the smoke's rebuilt worker). Used by `pnpm webapp smoke`.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { contentType } from "../../desktop/serve.ts";
import { BIG_FILES_PATH, parseBigFileList, type BigBucket } from "../../webapp/big-files.ts";
import type { FanBucket } from "../../webapp/fan-made.ts";
import { parseRange } from "../../webapp/sw/range.ts";
import worker from "../../webapp/worker.ts";
import { headersFor, parseHeadersFile } from "./headers-file.ts";
import { standInBucket, standInFanMade } from "./stand-in-bucket.ts";

/** Files to serve in place of, or beside, the export's: by path in the export, with no leading slash. */
export type Bytes = Uint8Array<ArrayBuffer>;
export type Overlay = Map<string, Bytes | string>;

export type Site = { fetch(request: Request): Promise<Response>; read(file: string): Bytes | null };

/** The files `/a/b` and `/a/b/` may name, in the order the asset server tries them: `/` is `index.html`. */
export function candidatesFor(pathname: string): string[] | null {
  const parts: string[] = [];
  for (const part of pathname.split("/")) {
    if (part === "") continue;
    try {
      parts.push(decodeURIComponent(part));
    } catch {
      return null;
    }
  }
  if (parts.some((part) => part === ".." || part === ".")) return null;
  if (parts.length === 0) return ["index.html"];
  const base = parts.join("/");
  return pathname.endsWith("/") ? [`${base}/index.html`, `${base}.html`] : [base, `${base}.html`, `${base}/index.html`];
}

/** Where the stand-in for the fan-made bucket reads the pictures it holds, by SHA-256: a file of the export's folder or of the overlay, which `_headers` and `.assetsignore` never name. */
export const FAN_MADE_STAND_IN = ".fan-made/";

/** The static asset server and the Worker over the export in `dir`. */
export function createSite(dir: string, overlay: Overlay = new Map()): Site {
  const read = (file: string): Bytes | null => {
    const put = overlay.get(file);
    if (put !== undefined) return typeof put === "string" ? new TextEncoder().encode(put) : put;
    const at = path.join(dir, file);
    return existsSync(at) && statSync(at).isFile() ? new Uint8Array(readFileSync(at)) : null;
  };

  // The paths the deploy does not upload, as `.assetsignore` names them (`/path`, rooted at the export).
  const ignored = (): Set<string> => new Set(new TextDecoder().decode(read(".assetsignore") ?? new Uint8Array()).split("\n").filter((line) => line.startsWith("/")).map((line) => line.slice(1)));

  // The stand-in bucket over the export's list of big files, made once for each version of the list.
  let bucket: { text: string; bucket: BigBucket } | null = null;
  function bigFiles(): BigBucket {
    const text = new TextDecoder().decode(read(BIG_FILES_PATH.slice(1)) ?? new Uint8Array());
    if (bucket?.text !== text) {
      const list = parseBigFileList(JSON.parse(text));
      if (!list) throw new Error(`${BIG_FILES_PATH} is not a list of big files`);
      bucket = { text, bucket: standInBucket(read, list) };
    }
    return bucket.bucket;
  }
  const fanMade: FanBucket = standInFanMade((key) => read(`${FAN_MADE_STAND_IN}${key}`));
  const assets = { fetch: (request: Request) => asset(request) };

  async function asset(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const left = ignored();
    const found = candidatesFor(url.pathname)?.find((file) => read(file) !== null && !left.has(file));
    if (!found) return new Response("Not found", { status: 404 });
    const body = read(found) as Bytes;
    const headers = headersFor(parseHeadersFile(new TextDecoder().decode(read("_headers") ?? new Uint8Array())), url.pathname);
    headers.set("content-type", contentType(found));
    headers.set("accept-ranges", "bytes");
    const range = parseRange(request.headers.get("range"), body.length);
    if (range === "unsatisfiable") {
      headers.set("content-range", `bytes */${body.length}`);
      return new Response(null, { status: 416, headers });
    }
    if (range) {
      headers.set("content-range", `bytes ${range.start}-${range.end}/${body.length}`);
      return new Response(request.method === "HEAD" ? null : body.slice(range.start, range.end + 1), { status: 206, headers });
    }
    return new Response(request.method === "HEAD" ? null : body, { status: 200, headers });
  }

  return {
    read,
    async fetch(request) {
      const direct = await asset(request);
      if (direct.status !== 404) return direct;
      return worker.fetch(request, { ASSETS: assets, BIG_FILES: bigFiles(), FAN_MADE: fanMade });
    },
  };
}

/** Serves the site on 127.0.0.1 (`port` 0 picks a free one). */
export function serveSite(site: Site, port = 0): Promise<{ server: Server; base: string }> {
  const server = createServer((incoming, outgoing) => {
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) if (typeof value === "string") headers.set(name, value);
    const address = server.address() as AddressInfo;
    const request = new Request(`http://127.0.0.1:${address.port}${incoming.url ?? "/"}`, { method: incoming.method ?? "GET", headers });
    site.fetch(request).then(
      async (response) => {
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      },
      (error: unknown) => {
        outgoing.writeHead(500);
        outgoing.end(error instanceof Error ? error.message : "error");
      },
    );
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` })));
}
