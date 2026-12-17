// The Spanish and German card pictures (docs/architecture.md, Web app, Which pictures; plan docs/plans/spanish-german-pictures.md). A prepared picture is a file of the private R2 bucket
// `LANGUAGE_PICTURES` (webapp/wrangler.toml), stored as `<code>/<sha256>` by `pnpm webapp language push` and answered by worker.ts on the site's own origin at `/pictures/<code>/<sha256>`,
// as the fan-made pictures are (fan-made.ts). The bucket is apart from the fan-made ones, so one language's files can be removed alone. Only `es` and `de` exist: any other path under
// `/pictures/` is a 404. Pure over its arguments, so language.test.ts runs it.
import { fanMadeResponse, type FanBucket } from "./fan-made.ts";

/** The name of the R2 binding in the deploy's configuration and in the Worker's environment. */
export const LANGUAGE_BINDING = "LANGUAGE_PICTURES";

/** The two languages the site holds pictures for, as their path names them. The folders of the pack (`spanish`, `german`) map to these in scripts/build/pack-language.ts, the one place that does. */
export const LANGUAGE_CODES = ["es", "de"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

/** The folder of the site's own origin the pictures are asked at. */
export const LANGUAGE_PATH = "/pictures/";

/** The path a picture is asked at. */
export const languagePath = (code: LanguageCode, sha256: string): string => `${LANGUAGE_PATH}${code}/${sha256}`;

/** The bucket's key of a picture: the same path without its folder. */
export const languageKey = (code: LanguageCode, sha256: string): string => `${code}/${sha256}`;

/** The language and SHA-256 a request path names, or null when it is no language picture's path. */
export function languageRequest(pathname: string): { code: LanguageCode; sha256: string } | null {
  const match = /^\/pictures\/(es|de)\/([0-9a-f]{64})$/.exec(pathname);
  return match ? { code: match[1] as LanguageCode, sha256: match[2] as string } : null;
}

/**
 * The answer to a GET or HEAD under `/pictures/`, or null for a path outside it. A path that is no `es` or `de` picture's is a 404 with the site's headers; a hit is a JPEG with the fan-made
 * pictures' headers and caching (an ETag that is the hash, a year, immutable); a miss, or no bound bucket, is a 404 that is not stored. Nothing is logged.
 */
export async function languageResponse(request: Request, pathname: string, siteHeaders: readonly (readonly [string, string])[], bucket: FanBucket | undefined): Promise<Response | null> {
  if (!pathname.startsWith(LANGUAGE_PATH)) return null;
  const asked = languageRequest(pathname);
  if (!asked) return fanMadeResponse(request, "", siteHeaders, undefined);
  const inLanguage: FanBucket | undefined = bucket && {
    get: async (hash) => {
      const object = await bucket.get(languageKey(asked.code, hash));
      return object && { body: object.body, httpMetadata: { contentType: "image/jpeg" } };
    },
  };
  return fanMadeResponse(request, asked.sha256, siteHeaders, inLanguage);
}
