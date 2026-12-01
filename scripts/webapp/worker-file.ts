// The service worker's file (docs/architecture.md, Web app): the code of webapp/sw bundled by esbuild, with the build's files written in front of it as SW_CONFIG. The config
// lists the shell with a hash of each file and names every large file, so the worker's bytes change whenever the shell, the list of large files, a header or the worker's own code changes,
// which is what makes a browser install a new worker. The planning is pure and tested (worker-file.test.ts); only `writeServiceWorker` touches the disk.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { build } from "esbuild";

import { FILES_CACHE, shellCacheName, SHELL_CACHE_PREFIX, SKIP_WAITING_MESSAGE, WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import type { ShellEntry, SwConfig } from "../../webapp/sw/config.ts";
import { isHeld, kindOf } from "../../webapp/sw/kinds.ts";
import { SITE_HEADERS, type SiteFile } from "./site.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const ENTRY = path.join(ROOT, "webapp", "sw", "worker.ts");

/** A hash of a file's content: the first 16 hex digits of its SHA-256. */
export function hashOf(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

const byPath = (a: SiteFile, b: SiteFile) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

/**
 * What the worker holds, from the export's files (`left` out: the files over Cloudflare's limit, which the site does not serve), sorted by path. Only a shell file is hashed
 * (`hash` reads it); a large file is named, and its name holds its hash.
 */
export function planFiles(files: readonly SiteFile[], left: readonly SiteFile[], hash: (path: string) => string): { shell: ShellEntry[]; files: string[] } {
  const skipped = new Set(left.map((file) => file.path));
  const held = files.filter((file) => isHeld(file.path, WORKER_FILE) && !skipped.has(file.path)).sort(byPath);
  return {
    shell: held.filter((file) => kindOf(file.path) === "shell").map((file) => ({ path: file.path, hash: hash(file.path), size: file.size })),
    files: held.filter((file) => kindOf(file.path) === "files").map((file) => file.path),
  };
}

/** The build's version: a hash of the worker's code and of the files and headers it will hold. */
export function versionOf(code: string, shell: readonly ShellEntry[], files: readonly string[], pages: readonly string[]): string {
  const lines = [code, ...shell.map((entry) => `${entry.path}\t${entry.hash}`), files.join("\n"), pages.join("\n"), JSON.stringify(SITE_HEADERS)];
  return createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 12);
}

export function configOf(code: string, plan: { shell: ShellEntry[]; files: string[] }, pages: readonly string[]): SwConfig {
  const version = versionOf(code, plan.shell, plan.files, pages);
  return {
    version,
    shellCache: shellCacheName(version),
    shellPrefix: SHELL_CACHE_PREFIX,
    filesCache: FILES_CACHE,
    skipMessage: SKIP_WAITING_MESSAGE,
    shell: plan.shell,
    files: plan.files.join("\n"),
    pages: [...pages],
    headers: SITE_HEADERS.map(([name, value]): [string, string] => [name, value]),
  };
}

/** The worker's file: the config as a constant, then the bundled code. */
export function workerSource(code: string, config: SwConfig): string {
  return `const SW_CONFIG=${JSON.stringify(config)};\n${code}`;
}

/** The worker's code, bundled and minified, with no config. */
export async function bundleWorker(): Promise<string> {
  const result = await build({ entryPoints: [ENTRY], bundle: true, write: false, format: "iife", platform: "browser", target: "es2022", minify: true, legalComments: "none", logLevel: "warning" });
  const output = result.outputFiles[0];
  if (!output) throw new Error("esbuild wrote no service worker");
  return output.text;
}

/** Writes the worker into the export and returns what it holds. `files` is every file of the export now, `left` the ones the site does not serve. */
export async function writeServiceWorker(dir: string, files: readonly SiteFile[], left: readonly SiteFile[], pages: readonly string[]): Promise<{ config: SwConfig; size: number }> {
  const code = await bundleWorker();
  const config = configOf(code, planFiles(files, left, (file) => hashOf(readFileSync(path.join(dir, file)))), pages);
  const source = workerSource(code, config);
  writeFileSync(path.join(dir, WORKER_FILE), source);
  return { config, size: Buffer.byteLength(source) };
}
