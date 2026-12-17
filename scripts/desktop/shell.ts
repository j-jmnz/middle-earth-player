// What the desktop commands share: the version a build carries, the shell's bundle (desktop/main.ts and preload.ts, bundled by esbuild into desktop/build/app with
// the package.json electron-builder reads) and the web export a desktop build serves. Folders: desktop/build/app (the shell), desktop/build/web (the export a
// package carries), desktop/build/web-e2e (the seeded export the smoke test serves), desktop/out (installers); all gitignored.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { build } from "esbuild";

import { APP_NAME } from "../../desktop/identity.ts";
import type { Log } from "../log.ts";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const BUILD = path.join(ROOT, "desktop", "build");
export const APP_DIR = path.join(BUILD, "app");
export const WEB_DIR = path.join(BUILD, "web");
export const WEB_E2E_DIR = path.join(BUILD, "web-e2e");
export const OUT_DIR = path.join(ROOT, "desktop", "out");

// app.config.js stamps the phone's version from APP_VERSION and rejects anything but <major>.<minor>.<patch>; the desktop build takes the same variable and the same check.
const { versionCodeOf } = createRequire(import.meta.url)("../../app.config.js") as { versionCodeOf: (version: string) => number };

/** The version a desktop build carries: APP_VERSION when set (the release workflow sets it from the tag), otherwise package.json's 0.0.0. */
export function desktopVersion(appVersion: string | undefined): string {
  if (!appVersion) return "0.0.0";
  versionCodeOf(appVersion);
  return appVersion;
}

/** The package.json electron-builder reads from desktop/build/app: the shell's entry and its name, with no dependency (the bundle holds everything but Electron). */
export function appPackage(version: string): Record<string, unknown> {
  return {
    name: "middle-earth-player",
    productName: APP_NAME,
    version,
    description: "An offline app for playing The Lord of the Rings: The Card Game solo. Fan-made, not affiliated with Fantasy Flight Games.",
    license: "MIT",
    homepage: "https://github.com/j-jmnz/middle-earth-player#readme",
    author: { name: "Middle-Earth Player contributors", email: "noreply@users.noreply.github.com" },
    main: "main.js",
  };
}

/** What esbuild puts in place of the shell's build-time names: `__DESKTOP_PICTURES__` (desktop/pictures.ts) is "full" when PICTURES=full, else "lean". */
export function shellDefines(pictures: string | undefined): Record<string, string> {
  // app.config.js (withUpdates) takes the same values for the phone builds.
  if (pictures !== undefined && pictures !== "" && pictures !== "full") throw new Error(`PICTURES must be "full" or unset, not "${pictures}"`);
  return { __DESKTOP_PICTURES__: JSON.stringify(pictures === "full" ? "full" : "lean") };
}

/** Bundles the main process and the preload into desktop/build/app. */
export async function bundleShell(log: Log, version: string): Promise<void> {
  const define = shellDefines(process.env["PICTURES"]);
  rmSync(APP_DIR, { recursive: true, force: true });
  mkdirSync(APP_DIR, { recursive: true });
  await log.stepAsync("esbuild desktop/main.ts and preload.ts", async () => {
    await build({
      entryPoints: { main: path.join(ROOT, "desktop", "main.ts"), preload: path.join(ROOT, "desktop", "preload.ts") },
      outdir: APP_DIR,
      bundle: true,
      platform: "node",
      format: "cjs",
      target: "node22",
      external: ["electron"],
      define,
      minify: false,
      sourcemap: false,
      logLevel: "warning",
    });
  });
  writeFileSync(path.join(APP_DIR, "package.json"), `${JSON.stringify(appPackage(version), null, 2)}\n`);
}

// pnpm gives every script the NODE_OPTIONS of pnpm-workspace.yaml (--disable-warning=...), which Electron refuses: a launch with it never answers. Node's flags are not Electron's.
/** The environment without NODE_OPTIONS, for an Electron child (Node's spawn and Playwright both leave out a variable that is undefined). */
export function withoutNodeOptions<Env extends Readonly<Record<string, string | undefined>>>(env: Env): Env {
  return { ...env, NODE_OPTIONS: undefined };
}

// One argument as cmd takes it (pnpmCommand).
function quotedForCmd(arg: string): string {
  if (/[%"\r\n]/.test(arg)) throw new Error(`cmd cannot take the argument ${JSON.stringify(arg)}: it holds %, a quote or a line break`);
  return /[\s&|^<>()]/.test(arg) || arg === "" ? `"${arg}"` : arg;
}

/**
 * How to run `pnpm <args>` from a script with no shell, so a path with a space stays one argument on every OS. Under pnpm, `npm_execpath` is pnpm's own script, run
 * with this Node; on Windows `pnpm` alone is `pnpm.cmd`, which only a shell finds, so without `npm_execpath` the arguments are quoted for cmd instead: one with
 * a space or a character cmd acts on (`& | ^ < > ( )`) goes in double quotes, where cmd reads those as text. cmd expands `%NAME%` and ends a command at a
 * line break even inside quotes, and no escape keeps a `"` from ending them, so an argument with `%`, `"` or a line break is refused.
 */
export function pnpmCommand(args: readonly string[], env: Readonly<Record<string, string | undefined>> = process.env, platform: string = process.platform): { command: string; args: string[]; shell: boolean } {
  const runner = env["npm_execpath"];
  if (runner && /\.c?js$/.test(runner)) return { command: process.execPath, args: [runner, ...args], shell: false };
  if (platform !== "win32") return { command: "pnpm", args: [...args], shell: false };
  return { command: "pnpm", args: args.map(quotedForCmd), shell: true };
}

export type ExportOptions = { out: string; env?: Record<string, string> };

/** Exports the web build for the desktop (`expo export -p web` with EXPO_PUBLIC_DESKTOP=1) into `out`. The packs it serves (pnpm assets) are made before. */
export function exportDesktopWeb(log: Log, { out, env }: ExportOptions): void {
  log.step(`expo export -p web (desktop) to ${path.relative(ROOT, out)}`, () => {
    const pnpm = pnpmCommand(["exec", "expo", "export", "-p", "web", "--output-dir", out]);
    execFileSync(pnpm.command, pnpm.args, {
      cwd: ROOT,
      shell: pnpm.shell,
      stdio: ["ignore", "ignore", "inherit"],
      env: { ...process.env, EXPO_PUBLIC_DESKTOP: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1", CI: "1", ...env },
    });
  });
}

/** Runs `pnpm assets <packs>` (every pack when none is named). */
export function packAssets(log: Log, packs: readonly string[], extra: readonly string[] = []): void {
  log.step(`pnpm assets ${packs.join(" ")}`.trim(), () => {
    const pnpm = pnpmCommand(["assets", ...packs, ...extra]);
    execFileSync(pnpm.command, pnpm.args, { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"], shell: pnpm.shell });
  });
}
