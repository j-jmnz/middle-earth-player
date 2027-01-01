// What a release's pack reads of the language bucket (scripts/build/pack-language.ts): each language's manifest, the rows `pnpm webapp language push` wrote last, after it confirmed the bucket holds every
// file they name. The bucket is read from Cloudflare's API in this process (bucket-api.ts), with the token and account the fan-made store uses (fan-made-data.ts, `releaseStore`): no secrets, no reader,
// and the pack lists nothing; a missing object (404) is no manifest; any other answer throws, so a failing read is never taken for an empty list. Pure over its arguments, so language-data.test.ts runs it.
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import type { ManifestReader } from "../build/pack-language.ts";
import { objectBody, type ApiFetch } from "./bucket-api.ts";
import { LANGUAGE_BUCKETS } from "./deploy-config.ts";
import { manifestKey, parseManifest } from "./language-push.ts";

/** The reader of a language bucket's manifests: null for a missing one; any other failed answer throws. */
export function manifestReader(bucket: string, account: { id: string; token: string }, apiFetch: ApiFetch = (url, init) => fetch(url, init), waits?: readonly number[]): ManifestReader {
  return async (code): Promise<PreparedFile[] | null> => {
    const key = manifestKey(code);
    const body = await objectBody(bucket, key, account, apiFetch, waits);
    return body === null ? null : parseManifest(new TextDecoder().decode(body), `${bucket}/${key}`);
  };
}

/** The reader of the production language bucket's manifests, or null when the environment lacks the Cloudflare token or account. */
export function releaseManifests(env: Readonly<Record<string, string | undefined>> = process.env, apiFetch: ApiFetch = (url, init) => fetch(url, init), waits?: readonly number[]): ManifestReader | null {
  const token = env["CLOUDFLARE_API_TOKEN"];
  const id = env["CLOUDFLARE_ACCOUNT_ID"];
  if (!token || !id) return null;
  return manifestReader(LANGUAGE_BUCKETS.production, { id, token }, apiFetch, waits);
}
