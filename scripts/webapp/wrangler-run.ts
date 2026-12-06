// Runs Wrangler through pnpm (wrangler.ts says which release): `pnpm webapp deploy` and `pnpm webapp fan-made push` both store objects and read them back through it. It sends no usage data
// (docs/releasing.md, Web app); `stdout` "drop" keeps a downloaded object out of the log.
import { spawnSync } from "node:child_process";
import path from "node:path";

import { pnpmCommand } from "../desktop/shell.ts";
import { wranglerCommand } from "./wrangler.ts";

export type Run = { status: number | null; error?: Error };

const WEBAPP = path.resolve(import.meta.dirname, "..", "..", "webapp");

export function wrangler(args: readonly string[], env: NodeJS.ProcessEnv, stdout: "inherit" | "drop"): Run {
  const pnpm = pnpmCommand(wranglerCommand(args));
  return spawnSync(pnpm.command, pnpm.args, { cwd: WEBAPP, shell: pnpm.shell, stdio: ["ignore", stdout === "drop" ? "ignore" : "inherit", "inherit"], env });
}
