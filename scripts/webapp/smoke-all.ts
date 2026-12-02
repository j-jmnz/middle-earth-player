// `pnpm webapp smoke --browser all`: the smoke on Chromium and on WebKit at the same time (docs/releasing.md, Web app). Each engine is its own run of the smoke in a process of its own, so each has
// its own server on a port the system gives it (asset-server.ts, `serveSite` with port 0), its own browser and profile (Playwright makes a temporary one for each launch), its own
// in-memory overlay and its own module state, and nothing on disk is written by either. Their output is kept apart and printed after both ended, one block each (a collapsed group on GitHub
// Actions, with a failed run's block left open), and the run fails when either did. Two processes and not two runs in one: the checks keep state in module variables and each run is slow
// on its own thread, so the one that waits for a page does not wait for the other's checks.
import { spawn } from "node:child_process";

import { BROWSERS, type BrowserName } from "./smoke-args.ts";

/** What one engine's run left. */
export type EngineRun = { browser: BrowserName; code: number | null; output: string; ms: number };

/** The smoke's own arguments for one engine: `--browser` is the engine, whatever the first run was given. */
export function childArguments(args: readonly string[], browser: BrowserName): string[] {
  const out: string[] = [];
  for (let at = 0; at < args.length; at += 1) {
    if (args[at] === "--browser") at += 1;
    else out.push(args[at]!);
  }
  return [...out, "--browser", browser];
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(0)} s`;
const verdict = (run: EngineRun) => (run.code === 0 ? "passed" : "FAILED");

/** The text to print for both runs: a block for each engine, then the verdicts. `github` wraps a passed run in a group the page collapses; a failed run is left open and annotated. */
export function report(runs: readonly EngineRun[], wall: number, github: boolean): string {
  const blocks = runs.map((run) => {
    const title = `webapp smoke on ${run.browser}: ${verdict(run)} in ${seconds(run.ms)}`;
    const body = run.output.trimEnd();
    if (!github) return `===== ${title} =====\n${body}`;
    return run.code === 0 ? `::group::${title}\n${body}\n::endgroup::` : `::error::${title}\n${body}`;
  });
  const sum = runs.reduce((total, run) => total + run.ms, 0);
  return [...blocks, `webapp smoke: ${runs.map((run) => `${run.browser} ${verdict(run)} (${seconds(run.ms)})`).join(", ")}; ${seconds(wall)} for both, ${seconds(sum)} one after the other`].join("\n");
}

/** Runs one engine's smoke as a child of this process and keeps its output (the two streams in the order they came). */
export function runEngine(browser: BrowserName, args: readonly string[], script: string = process.argv[1]!, execArgv: readonly string[] = process.execArgv): Promise<EngineRun> {
  const started = performance.now();
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(process.execPath, [...execArgv, script, ...childArguments(args, browser)], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NO_COLOR: "1" } });
    const take = (chunk: Buffer) => {
      output += chunk.toString();
    };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    child.on("error", (error) => {
      output += `${error.message}\n`;
      resolve({ browser, code: 1, output, ms: performance.now() - started });
    });
    child.on("close", (code) => resolve({ browser, code, output, ms: performance.now() - started }));
  });
}

/** Both engines at once. Prints both reports and returns whether both passed. */
export async function runAll(args: readonly string[], run: (browser: BrowserName, args: readonly string[]) => Promise<EngineRun> = runEngine, print: (text: string) => void = (text) => void process.stderr.write(`${text}\n`)): Promise<boolean> {
  const started = performance.now();
  const runs = await Promise.all(BROWSERS.map((browser) => run(browser, args)));
  print(report(runs, performance.now() - started, process.env.GITHUB_ACTIONS === "true"));
  return runs.every((each) => each.code === 0);
}
