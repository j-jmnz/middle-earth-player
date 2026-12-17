// The app:// handler: serves the web export from disk with the headers of serve.ts. desktop/main.ts registers the scheme (before ready) and installs this once the app is ready.
import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";

import { protocol } from "electron";

import { fanMadeHash, languageHash, officialHash, pictureAnswer, siteHash, type FanMadeStore } from "./fan-made.ts";
import type { SiteLanguage } from "./policy.ts";
import { APP_HOST, APP_SCHEME } from "./identity.ts";
import { answerFor, parseRange, responseHeaders } from "./serve.ts";

/**
 * The scheme's privileges: a standard, secure origin (crypto.subtle and OPFS need a secure context), with fetch and streamed bodies, and V8's code cache, which
 * Chromium keeps only for http(s) unless a standard scheme asks for it: a launch after the first reuses the bundle's compiled code instead of compiling it again.
 */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
}

function plain(status: number, text: string): Response {
  return new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

// A kept fan-made picture, at `/fan-made/<sha256>`, a kept official one, at `/pictures/<sha256>`, a kept Italian one, at `/pictures-it/<sha256>`, or a kept Spanish or German one, at `/pictures-es/<sha256>` or `/pictures-de/<sha256>` (fan-made.ts): the same origin as the page, with the page's headers and the type read from the file's own bytes.
async function keptPicture(request: Request, store: FanMadeStore, sha256: string): Promise<Response> {
  const picture = await pictureAnswer(store, sha256);
  if (!picture) return plain(404, "Not found");
  const headers = { ...responseHeaders(picture.file, picture.size), "content-type": picture.type, "cache-control": "no-store" };
  return new Response(request.method === "HEAD" ? null : (Readable.toWeb(createReadStream(picture.file)) as ReadableStream), { status: 200, headers });
}

/** Answers every app:// request from the export `root()` names (the installer's, or the downloaded update's, desktop/updates.ts), and a fan-made, downloaded official, Italian, Spanish or German picture from its folder in the profile; any other host of the scheme is refused. */
export function serveApp(root: () => string, fanMade: FanMadeStore, official: FanMadeStore, language: FanMadeStore, site: Readonly<Record<SiteLanguage, FanMadeStore>>): void {
  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.hostname !== APP_HOST) return plain(404, "Not found");
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return plain(400, "Bad request");
    }
    const picture = fanMadeHash(pathname);
    if (picture !== null) return keptPicture(request, fanMade, picture);
    const own = officialHash(pathname);
    if (own !== null) return keptPicture(request, official, own);
    const italian = languageHash(pathname);
    if (italian !== null) return keptPicture(request, language, italian);
    const kept = siteHash(pathname);
    if (kept !== null) return keptPicture(request, site[kept.language], kept.sha256);
    const { file, status } = answerFor(root(), pathname);
    const size = statSync(file).size;
    const range = parseRange(request.headers.get("range"), size);
    const headers = responseHeaders(file, range ? range.end - range.start + 1 : size);
    if (range) headers["content-range"] = `bytes ${range.start}-${range.end}/${size}`;
    // A HEAD request opens no stream: nothing would read it and the file handle would stay open.
    const body = request.method === "HEAD" ? null : (Readable.toWeb(createReadStream(file, range ?? undefined)) as ReadableStream);
    return new Response(body, { status: range ? 206 : status, headers });
  });
}
