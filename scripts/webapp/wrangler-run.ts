// Runs Wrangler through pnpm (wrangler.ts says which release): `pnpm webapp deploy` and `pnpm webapp fan-made push` both store objects and read them back through it. It sends no usage data
// (docs/releasing.md, Web app); `stdout` "drop" keeps a downloaded object out of the log, and `objectExists` and `objectBody` keep the answer "no such object" out of it.
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

import { pnpmCommand } from "../desktop/shell.ts";
import { existsArgs, wranglerCommand } from "./wrangler.ts";

export type Run = { status: number | null; error?: Error };

const WEBAPP = path.resolve(import.meta.dirname, "..", "..", "webapp");

export function wrangler(args: readonly string[], env: NodeJS.ProcessEnv, stdout: "inherit" | "drop"): Run {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: WEBAPP, shell: pnpm.shell, stdio: ["ignore", stdout === "drop" ? "ignore" : "inherit", "inherit"], env });
}

/** Whether the bucket holds an object under `key`. Wrangler's "The specified key does not exist" is the answer no, so it stays out of the log; any other failure (a refused token, a bucket that does not exist) prints what Wrangler said. */
export function objectExists(bucket: string, key: string, env: NodeJS.ProcessEnv): boolean {
  const pnpm = pnpmCommand(wranglerCommand(existsArgs(bucket, key)));
  const run = spawnSync(pnpm.command, pnpm.args, { cwd: WEBAPP, shell: pnpm.shell, stdio: ["ignore", "ignore", "pipe"], env, encoding: "utf8" });
  if (run.status === 0) return true;
  if (!/key does not exist/i.test(run.stderr ?? "")) process.stderr.write(run.stderr ?? "");
  return false;
}

/**
 * The bytes of the object under `key`, or null when the bucket does not hold it. Any other failure (a refused token, a bucket that does not exist) throws with what Wrangler said, so a release's
 * pack (scripts/webapp/fan-made-data.ts, `releaseStore`) never reads a failure as a missing file.
 */
export function objectBody(bucket: string, key: string, env: NodeJS.ProcessEnv): Promise<Uint8Array | null> {
  const pnpm = pnpmCommand(wranglerCommand(existsArgs(bucket, key)));
  return new Promise((resolve, reject) => {
    const child = spawn(pnpm.command, pnpm.args, { cwd: WEBAPP, shell: pnpm.shell, stdio: ["ignore", "pipe", "pipe"], env });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    child.on("error", (error) => reject(new Error(`wrangler could not read ${bucket}/${key} (${error.message})`)));
    child.on("close", (status) => {
      if (status === 0) return resolve(new Uint8Array(Buffer.concat(out)));
      const said = Buffer.concat(err).toString("utf8");
      if (/key does not exist/i.test(said)) return resolve(null);
      reject(new Error(`wrangler could not read ${bucket}/${key}: ${said.trim() || `exit ${status ?? "signal"}`}`));
    });
  });
}
