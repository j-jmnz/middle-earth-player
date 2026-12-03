// The smoke's diagnostic worker (`pnpm webapp smoke --diagnose-worker`; docs/architecture.md, Web app, Check): the real worker's code bundled with a trace of each step of an answer, which the smoke reads from
// the page on a BroadcastChannel to find which step of a kept file's offline answer fails in a browser. It is made at run time and served by the smoke's own server as an overlay of `sw.js`; it is never
// written into an export (worker-file.test.ts checks that the real `sw.js` holds no trace of it).
import path from "node:path";

import { build } from "esbuild";

import type { SwConfig } from "../../webapp/sw/config.ts";
import { workerSource } from "./worker-file.ts";

const ENTRY = path.join(import.meta.dirname, "diagnostic-worker-entry.ts");

/** The diagnostic worker's file for an export whose own worker has `config`: the same config, so it keeps the same caches, and the traced code. */
export async function diagnosticWorker(config: SwConfig): Promise<string> {
  const result = await build({ entryPoints: [ENTRY], bundle: true, write: false, format: "iife", platform: "browser", target: "es2022", minify: true, legalComments: "none", logLevel: "warning" });
  const output = result.outputFiles[0];
  if (!output) throw new Error("esbuild wrote no diagnostic worker");
  return workerSource(output.text, config);
}
