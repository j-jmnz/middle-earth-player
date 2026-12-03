// .github/scripts/with-timeout.mjs: the limit the install step runs under (.github/actions/install, docs/releasing.md, Troubleshooting).
import { spawnSync } from "node:child_process";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "./tracked.ts";

const SCRIPT = path.join(ROOT, ".github", "scripts", "with-timeout.mjs");
const run = (...args: string[]) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", timeout: 30_000 });

describe("with-timeout.mjs", () => {
  it("passes the command's output and exit code through", () => {
    const ok = run("1", process.execPath, "-e", "console.log('done')");
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain("done");
    expect(run("1", process.execPath, "-e", "process.exit(3)").status).toBe(3);
  });

  it("stops a command that outlasts the limit and exits 124 with an error line", () => {
    const started = Date.now();
    const stuck = run("0.02", process.execPath, "-e", "setTimeout(() => {}, 120000)");
    expect(stuck.status).toBe(124);
    expect(stuck.stderr).toContain("ran longer than 0.02 minutes and was stopped");
    expect(Date.now() - started).toBeLessThan(15_000);
  });

  it("refuses a missing limit or command", () => {
    expect(run("0", process.execPath).status).toBe(2);
    expect(run("1").status).toBe(2);
  });
});
