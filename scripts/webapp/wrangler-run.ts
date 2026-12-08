// Runs Wrangler through pnpm (wrangler.ts says which release): `pnpm webapp deploy` and `pnpm webapp fan-made push` both store objects and read them back through it. It sends no usage data
// (docs/releasing.md, Web app); `stdout` "drop" keeps a downloaded object out of the log, and `objectExists` keeps the answer "no such object" out of it.
import { spawnSync } from "node:child_process";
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
