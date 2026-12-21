// Runs Wrangler through pnpm (wrangler.ts says which release): `pnpm webapp deploy` and the fan-made and language pushes store objects through it. It sends no usage data
// (docs/releasing.md, Web app). What a bucket holds is asked of Cloudflare's API in this process (bucket-api.ts), never of a Wrangler process.
import { spawnSync } from "node:child_process";
import path from "node:path";

import { pnpmCommand } from "../desktop/shell.ts";
import type { Log } from "../log.ts";
import { wranglerCommand } from "./wrangler.ts";

export type Run = { status: number | null; error?: Error };

const WEBAPP = path.resolve(import.meta.dirname, "..", "..", "webapp");

export function wrangler(args: readonly string[], env: NodeJS.ProcessEnv, stdout: "inherit" | "drop"): Run {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: WEBAPP, shell: pnpm.shell, stdio: ["ignore", stdout === "drop" ? "ignore" : "inherit", "inherit"], env });
}

/** The waits before each new attempt at a store Wrangler failed, in milliseconds: a 429 lasts until the account's 5-minute allowance comes back (bucket-api.ts). */
const PUT_WAITS_MS: readonly number[] = [30_000, 60_000, 120_000, 300_000];

/** Blocks this process for `ms`: a push runs Wrangler synchronously, one file at a time. */
const pause = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs Wrangler's store until it succeeds, waiting `PUT_WAITS_MS` between attempts (the object is named by its hash, so a second store of it changes nothing); throws past the last wait. */
export function storeWithRetries(args: readonly string[], env: NodeJS.ProcessEnv, what: string, log: Log): void {
  for (let attempt = 0; ; attempt += 1) {
    if (wrangler(args, env, "inherit").status === 0) return;
    const wait = PUT_WAITS_MS[attempt];
    if (wait === undefined) throw new Error(`wrangler could not store ${what}`);
    log.warn(`wrangler could not store ${what}: trying again in ${wait / 1000} s`);
    pause(wait);
  }
}
