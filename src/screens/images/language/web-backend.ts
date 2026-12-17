// The web app's side of the language downloads (docs/architecture.md, Web app): a backend over the large-file cache (`mep-files`), one for each language. An Italian picture is fetched from the owner's bucket in CORS mode
// (the site's `require-corp` admits a CORS answer, and its CSP names the bucket in `connect-src`); a Spanish or German one from the page's own origin at `/pictures/<language>/<sha256>`. It is checked against the row's
// size and SHA-256, and kept under the site's own path `/pictures-<language>/<sha256>`, which the service worker answers from the cache and never from the network (webapp/sw/kinds.ts). So every screen draws a picture of its own origin, offline too. Only that folder of the cache is read, written or deleted: the file cache holds the
// pictures, the music and the booklets as well. Pure over its deps, so web-backend.test.ts runs it with a fake cache and network.
import { isQuotaError } from "../web/runner";
import type { Failure } from "../fan-made/keep";
import type { Backend } from "../fan-made/run";
import { absentOf, addressOf as askedAddress, isHash, picturesPathOf, pathsOf, type LanguageCode, type LanguageFile } from "./files";

export type CacheLike = { keys(): Promise<readonly { url: string }[]>; put(url: string, response: Response): Promise<void>; delete(url: string): Promise<boolean> };

export type WebDeps = {
  /** The large-file cache, or null where the browser has none. */
  cache: () => Promise<CacheLike | null>;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** The lower-case hex SHA-256 of the bytes. */
  digest: (bytes: ArrayBuffer) => Promise<string>;
  /** The page's origin, which the kept pictures are asked at. */
  origin: string;
  /** Bytes the browser lets this origin still keep, or null when it does not say. */
  free: () => Promise<number | null>;
  /** The language this backend keeps; Italian when not given. */
  language?: LanguageCode;
};

/** The hash a cache entry's address names, or null when the address is not one of the language's pictures'. */
export function hashOf(url: string, origin: string, language: LanguageCode = "it"): string | null {
  const folder = picturesPathOf(language);
  if (!url.startsWith(`${origin}${folder}`)) return null;
  const name = url.slice(origin.length + folder.length);
  return isHash(name) ? name : null;
}

async function answerOf(deps: WebDeps, url: string): Promise<Response | Failure> {
  try {
    // No cookie, no referrer, no redirect: the one address of the list is asked, and what it answers is what is kept.
    return await deps.fetch(url, { mode: "cors", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
  } catch {
    return "offline";
  }
}

export function webBackend(files: readonly LanguageFile[], deps: WebDeps): Backend {
  const language = deps.language ?? "it";
  const folder = `${deps.origin}${picturesPathOf(language)}`;
  const paths = pathsOf(files);
  const sizes = new Map(files.map((file) => [file.sha256, file.size]));
  const absent = absentOf(language);
  const addressOf = (sha256: string): string => `${folder}${sha256}`;

  return {
    // Every picture of the folder with its listed size; an entry under the folder that is no hash of the list is returned too, so the scan drops it.
    held: async () => {
      const held = new Map<string, number>();
      const cache = await deps.cache();
      if (!cache) return held;
      for (const request of await cache.keys()) {
        const sha256 = hashOf(request.url, deps.origin, language);
        if (sha256 !== null) held.set(sha256, sizes.get(sha256) ?? 0);
        else if (request.url.startsWith(folder)) await cache.delete(request.url);
      }
      return held;
    },
    fetch: async (sha256, size) => {
      const path = paths.get(sha256);
      const url = isHash(sha256) && path !== undefined ? askedAddress(language, path, deps.origin) : null;
      const cache = await deps.cache();
      if (url === null || !cache) return "failed";
      const answer = await answerOf(deps, url);
      if (typeof answer === "string") return answer;
      if (absent.includes(answer.status)) {
        void answer.body?.cancel();
        return "missing";
      }
      if (answer.status !== 200) {
        void answer.body?.cancel();
        return "failed";
      }
      // A body larger than the row says is refused before it is read.
      if (Number(answer.headers.get("content-length")) > size) {
        void answer.body?.cancel();
        return "damaged";
      }
      let bytes: ArrayBuffer;
      try {
        bytes = await answer.arrayBuffer();
      } catch {
        return "offline";
      }
      if (bytes.byteLength > size || (await deps.digest(bytes)) !== sha256) return "damaged";
      try {
        await cache.put(addressOf(sha256), new Response(bytes, { headers: { "content-type": "image/jpeg" } }));
      } catch (error: unknown) {
        return isQuotaError(error) ? "no-room" : "failed";
      }
      return null;
    },
    remove: async (sha256) => {
      if (!isHash(sha256)) return;
      await (await deps.cache())?.delete(addressOf(sha256));
    },
    uri: (sha256) => {
      if (!isHash(sha256)) throw new Error("A picture is named by its SHA-256");
      return addressOf(sha256);
    },
    free: () => deps.free(),
  };
}
