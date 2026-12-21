// Reads an object of an R2 bucket from Cloudflare's API in this process, with the token and the account Wrangler reads (docs/releasing.md, Web app). It is the request `wrangler r2 object get
// --remote` makes; a release's pack reads the fan-made bucket's manifest, and each picture the manifest does not name, this way (fan-made-data.ts, `releaseStore`): a Wrangler process for each file took the pack over a minute. `listKeys` lists
// a bucket's keys under a prefix in pages of 1000, so a push asks once what the bucket holds instead of once per file (language.ts, fan-made.ts, deploy.ts): the API allows 1200 requests in 5 minutes,
// and a listing reads no object's body, where Wrangler's `r2 object get` starts a process and downloads the whole file to say it is there.
export const API = "https://api.cloudflare.com/client/v4";

/** The part of `fetch` this uses: a GET with the token, ended by a timeout. */
export type ApiFetch = (url: string, init: { method: "GET"; headers: Record<string, string>; signal: AbortSignal }) => Promise<{ status: number; arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> }>;

export type Account = { id: string; token: string };

const TIMEOUT_MS = 60_000;

/** The waits between the attempts at one object, in milliseconds. */
export const RETRY_WAITS_MS: readonly number[] = [1_000, 4_000, 15_000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The answer to one request: the bytes, null for 404, "again" for what another attempt can mend (no answer, 429, 5xx); any other status throws with what the API said, the token never in it. */
async function once(url: string, account: Account, doFetch: ApiFetch, name: string): Promise<Uint8Array | null | { again: string }> {
  let status: number;
  let said: string;
  try {
    const answer = await doFetch(url, { method: "GET", headers: { Authorization: `Bearer ${account.token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (answer.status === 200) return new Uint8Array(await answer.arrayBuffer());
    if (answer.status === 404) return null;
    status = answer.status;
    said = (await answer.text()).trim().slice(0, 500);
  } catch (error: unknown) {
    return { again: error instanceof Error ? error.message : "no answer" };
  }
  if (status === 429 || status >= 500) return { again: `status ${status}` };
  throw new Error(`Cloudflare could not read ${name}: status ${status}${said ? `: ${said}` : ""}`);
}

/** The answer to `url` once another attempt no longer helps: the bytes, or null for 404. Each "again" answer waits the next of `waits`; past the last it throws. */
async function withRetries(url: string, account: Account, doFetch: ApiFetch, name: string, waits: readonly number[]): Promise<Uint8Array | null> {
  for (let attempt = 0; ; attempt += 1) {
    const answer = await once(url, account, doFetch, name);
    if (answer === null || answer instanceof Uint8Array) return answer;
    const wait = waits[attempt];
    if (wait === undefined) throw new Error(`Cloudflare could not read ${name} (${answer.again})`);
    await sleep(wait);
  }
}

/**
 * The bytes of the object under `key`, or null when the bucket does not hold it (404). A dropped connection, a timeout, 429 and 5xx are tried again after each wait; any other answer (a refused
 * token, a bucket that does not exist) throws with what the API said, so a release's pack never reads a failure as a missing file.
 */
export function objectBody(bucket: string, key: string, account: Account, doFetch: ApiFetch = (url, init) => fetch(url, init), waits: readonly number[] = RETRY_WAITS_MS): Promise<Uint8Array | null> {
  const url = `${API}/accounts/${encodeURIComponent(account.id)}/r2/buckets/${encodeURIComponent(bucket)}/objects/${encodeURIComponent(key)}`;
  return withRetries(url, account, doFetch, `${bucket}/${key}`, waits);
}

/** The waits between the attempts at one page of a listing: longer than an object's, since a 429 there means the account's 5-minute allowance is spent. */
export const LIST_WAITS_MS: readonly number[] = [5_000, 30_000, 60_000, 120_000, 300_000];

type ListPage = { success?: boolean; result?: { key?: unknown }[]; result_info?: { cursor?: string; is_truncated?: boolean } | null };

/**
 * Every key the bucket holds under `prefix` (the whole bucket for ""), read page by page (`cursor`) from the API's object listing. Retries as `objectBody` does; a 404 (no such bucket) or a page that is not a listing
 * throws, so a push never reads a failure as an empty bucket.
 */
export async function listKeys(bucket: string, prefix: string, account: Account, doFetch: ApiFetch = (url, init) => fetch(url, init), waits: readonly number[] = LIST_WAITS_MS): Promise<Set<string>> {
  const keys = new Set<string>();
  const base = `${API}/accounts/${encodeURIComponent(account.id)}/r2/buckets/${encodeURIComponent(bucket)}/objects?${prefix === "" ? "" : `prefix=${encodeURIComponent(prefix)}&`}per_page=1000`;
  for (let cursor: string | undefined; ; ) {
    const name = `the listing of ${bucket}/${prefix}`;
    const body = await withRetries(cursor === undefined ? base : `${base}&cursor=${encodeURIComponent(cursor)}`, account, doFetch, name, waits);
    if (body === null) throw new Error(`Cloudflare has no bucket ${bucket}: create it first (docs/releasing.md, Web app)`);
    const page = JSON.parse(new TextDecoder().decode(body)) as ListPage;
    if (page.success !== true || !Array.isArray(page.result)) throw new Error(`${name} is not a listing`);
    for (const object of page.result) if (typeof object.key === "string") keys.add(object.key);
    if (page.result_info?.is_truncated !== true || !page.result_info.cursor) return keys;
    cursor = page.result_info.cursor;
  }
}

/** Whether the bucket holds an object under `key`: a listing of the keys that start with it, so no body is read. Throws as `listKeys` does. */
export async function hasKey(bucket: string, key: string, account: Account, doFetch: ApiFetch = (url, init) => fetch(url, init), waits: readonly number[] = LIST_WAITS_MS): Promise<boolean> {
  return (await listKeys(bucket, key, account, doFetch, waits)).has(key);
}
