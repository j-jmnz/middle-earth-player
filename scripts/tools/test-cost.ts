import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

import { ROOT } from "../data/paths.ts";
import { runScript, type Log } from "../log.ts";
import { formatSummary, summarize, type Times } from "./test-cost-summary.ts";

// `pnpm test cost [vitest filters and arguments]`: one vitest run with the cost reporter (scripts/tools/test-cost-reporter.ts: each file's collect, hooks
// and tests) and the `dot` reporter, so a pass prints only this summary and a failure prints in full. The summary is the run's wall time, the groups of
// scripts/tools/test-cost-summary.ts and the 20 slowest files. A run with no filter also writes the times to .cache/test-times.json; with file filters it
// measures just those files, so one group can be measured alone. Every change that claims a speed-up reports its before and after from this command.

const TIMES_FILE = path.join(ROOT, ".cache", "test-times.json");

function main(log: Log): void {
  const args = process.argv.slice(2);
  const filtered = args.some((arg) => !arg.startsWith("-"));
  const dir = mkdtempSync(path.join(os.tmpdir(), "test-cost-"));
  const out = path.join(dir, "times.json");
  try {
    const vitest = path.join(path.dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");
    const begin = performance.now();
    const child = spawnSync(process.execPath, [vitest, "run", ...args, "--reporter=dot", "--reporter=./scripts/tools/test-cost-reporter.ts"], { cwd: ROOT, stdio: "inherit", env: { ...process.env, TEST_COST_OUT: out } });
    const wallMs = performance.now() - begin;
    if (child.status !== 0) process.exitCode = child.status ?? 1;
    if (!existsSync(out)) {
      log.error("vitest wrote no times");
      process.exitCode = process.exitCode ?? 1;
      return;
    }
    const times = JSON.parse(readFileSync(out, "utf8")) as Times;
    for (const line of formatSummary(summarize(times), wallMs)) process.stdout.write(`${line}\n`);
    if (!filtered && child.status === 0) {
      mkdirSync(path.dirname(TIMES_FILE), { recursive: true });
      writeFileSync(TIMES_FILE, JSON.stringify(times, null, 1));
      log.info(`wrote ${path.relative(ROOT, TIMES_FILE)}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void runScript("test:cost", main, { done: false });
