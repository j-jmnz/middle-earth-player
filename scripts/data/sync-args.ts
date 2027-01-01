import { parseArgs } from "../cli-args.ts";

export const SYNC_USAGE =
  "Usage: pnpm data sync [<source>...] [--pack <pack>] [--codes <code,code,...>] [--branch alep] [--from <zip or folder>] (no source: every source but scans, pictures, nightmare, alep, alep-spanish, italian, spanish, spanish-text, spanish-hd, german, rulings and upscale; --from names the delivery of spanish-hd; --branch alep pins only the plugin's alep branch, for dragncards)";

/** The sources named on the command line: a misspelt flag throws and `--help` asks for the usage, so neither refreshes every source. */
export function syncArguments(argv: readonly string[]): { wanted: string[]; help: boolean; branch: string | null; from: string | null } {
  const parsed = parseArgs(argv, SYNC_USAGE, { spaced: ["pack", "codes", "branch", "from"] });
  const branch = parsed.flags.get("branch") ?? null;
  if (parsed.flags.has("branch") && (branch === null || !parsed.positional.includes("dragncards"))) throw new Error(`--branch takes a branch and goes with dragncards.\n${SYNC_USAGE}`);
  const from = parsed.flags.get("from") ?? null;
  const delivery = parsed.positional.includes("spanish-hd");
  if (parsed.flags.has("from") && (from === null || !delivery)) throw new Error(`--from takes a zip or a folder and goes with spanish-hd.\n${SYNC_USAGE}`);
  if (delivery && from === null && !parsed.help) throw new Error(`spanish-hd takes --from <zip or folder>.\n${SYNC_USAGE}`);
  return { wanted: parsed.positional, help: parsed.help, branch, from };
}
