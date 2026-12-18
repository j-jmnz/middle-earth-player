// `pnpm accounts owner-client`: bundles the script of the owner's statistics page (accounts/owner-client.ts and the files it imports) with esbuild and writes it, as a string, to
// accounts/owner-client.generated.ts, which the account server puts in the page (accounts/owner-page.ts). The Worker does not bundle it itself: the page needs it as text. owner-client.test.ts fails while
// the written file is not what this command writes now, so run it after any change to the page's script.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

import { runScript, type Log } from "../log.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const OWNER_CLIENT_FILE = path.join(ROOT, "accounts", "owner-client.generated.ts");

/** The page's script, minified, as one immediately run function. */
export async function bundleOwnerClient(): Promise<string> {
  const result = await build({
    entryPoints: [path.join(ROOT, "accounts", "owner-client.ts")],
    bundle: true,
    write: false,
    format: "iife",
    minify: true,
    target: "es2022",
    legalComments: "none",
    charset: "utf8",
    logLevel: "silent",
  });
  return result.outputFiles[0].text.trim();
}

/** accounts/owner-client.generated.ts for a bundle. */
export function ownerClientModule(bundle: string): string {
  return [
    "// Written by pnpm accounts owner-client (scripts/accounts/owner-client.ts) from accounts/owner-client.ts and the files it imports. Do not edit.",
    "// The script of the owner's statistics page, which owner-page.ts runs under a nonce.",
    `export const OWNER_CLIENT = ${JSON.stringify(bundle)};`,
    "",
  ].join("\n");
}

async function main(log: Log): Promise<void> {
  const text = ownerClientModule(await bundleOwnerClient());
  const before = readFileSync(OWNER_CLIENT_FILE, { encoding: "utf8", flag: "a+" });
  if (before === text) return log.notice("owner-client: unchanged");
  writeFileSync(OWNER_CLIENT_FILE, text);
  log.notice(`owner-client: wrote ${path.relative(ROOT, OWNER_CLIENT_FILE)} (${Math.round(text.length / 1024)} KiB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void runScript("accounts:owner-client", main);
