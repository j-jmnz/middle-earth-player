import { parseArgs } from "../cli-args.ts";

export const SYNC_USAGE =
  "Usage: pnpm data sync [<source>...] [--pack <pack>] [--codes <code,code,...>] [--branch alep] (no source: every source but scans, pictures, nightmare, alep, alep-spanish, italian, spanish, german, rulings and upscale; --branch alep pins only the plugin's alep branch, for dragncards)";

/** The sources named on the command line: a misspelt flag throws and `--help` asks for the usage, so neither refreshes every source. */
export function syncArguments(argv: readonly string[]): { wanted: string[]; help: boolean; branch: string | null } {
  const parsed = parseArgs(argv, SYNC_USAGE, { spaced: ["pack", "codes", "branch"] });
  const branch = parsed.flags.get("branch") ?? null;
  if (parsed.flags.has("branch") && (branch === null || !parsed.positional.includes("dragncards"))) throw new Error(`--branch takes a branch and goes with dragncards.\n${SYNC_USAGE}`);
  return { wanted: parsed.positional, help: parsed.help, branch };
}
