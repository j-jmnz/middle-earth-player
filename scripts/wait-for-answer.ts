// The poll the three deploy scripts (stats, accounts, rooms) run after a production deploy: a first custom domain takes a while to start, so the host is asked a few times until it answers as the server does.
const TRIES = 12;
const GAP_MS = 15_000;
const TIMEOUT_MS = 20_000;

export interface WaitOptions {
  readonly tries?: number;
  readonly gapMs?: number;
  /** The status of one ask: 0 when the ask failed. A test passes its own. */
  readonly ask?: (url: string) => Promise<number>;
  readonly sleep?: (ms: number) => Promise<void>;
}

const askOnce = (url: string): Promise<number> => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then((answer) => answer.status, () => 0);
const sleepMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks `url` until `accepts(status)`; gives the accepted status, or the last one (0 for no answer) after the last try. It does not wait after the last try. */
export async function waitForAnswer(url: string, accepts: (status: number) => boolean, options: WaitOptions = {}): Promise<{ readonly ok: boolean; readonly status: number }> {
  const tries = options.tries ?? TRIES;
  const ask = options.ask ?? askOnce;
  const sleep = options.sleep ?? sleepMs;
  let status = 0;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    status = await ask(url);
    if (accepts(status)) return { ok: true, status };
    if (attempt < tries - 1) await sleep(options.gapMs ?? GAP_MS);
  }
  return { ok: false, status };
}
