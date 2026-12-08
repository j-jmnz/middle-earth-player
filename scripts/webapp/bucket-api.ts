// Reads an object of an R2 bucket from Cloudflare's API in this process, with the token and the account Wrangler reads (docs/releasing.md, Web app). It is the request `wrangler r2 object get
// --remote` makes; a release's pack reads every fan-made picture this way (fan-made-data.ts, `releaseStore`), and a Wrangler process for each file took the pack over a minute.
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

/**
 * The bytes of the object under `key`, or null when the bucket does not hold it (404). A dropped connection, a timeout, 429 and 5xx are tried again after each wait; any other answer (a refused
 * token, a bucket that does not exist) throws with what the API said, so a release's pack never reads a failure as a missing file.
 */
export async function objectBody(bucket: string, key: string, account: Account, doFetch: ApiFetch = (url, init) => fetch(url, init), waits: readonly number[] = RETRY_WAITS_MS): Promise<Uint8Array | null> {
  const name = `${bucket}/${key}`;
  const url = `${API}/accounts/${encodeURIComponent(account.id)}/r2/buckets/${encodeURIComponent(bucket)}/objects/${encodeURIComponent(key)}`;
  for (let attempt = 0; ; attempt += 1) {
    const answer = await once(url, account, doFetch, name);
    if (answer === null || answer instanceof Uint8Array) return answer;
    const wait = waits[attempt];
    if (wait === undefined) throw new Error(`Cloudflare could not read ${name} (${answer.again})`);
    await sleep(wait);
  }
}
