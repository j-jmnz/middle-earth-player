// `--browser all` (smoke-all.ts): each engine's arguments, one block of output for each, both runs at once, a failed engine run once more, and a failure of either twice fails the whole.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { childArguments, report, runAll, runEngine, type EngineRun } from "./smoke-all.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

const run = (browser: "chromium" | "webkit", code: number, output = `${browser} output\n`, ms = 60_000): EngineRun => ({ browser, code, output, ms });

describe("childArguments", () => {
  it("gives each engine the same arguments with its own --browser", () => {
    expect(childArguments(["--dir", "webapp/build/web", "--browser", "all", "--verbose"], "webkit")).toEqual(["--dir", "webapp/build/web", "--verbose", "--browser", "webkit"]);
    expect(childArguments(["--url", "https://x.example"], "chromium")).toEqual(["--url", "https://x.example", "--browser", "chromium"]);
  });
});

describe("report", () => {
  it("prints a block for each engine, then the wall time against the sum", () => {
    const text = report([run("chromium", 0), run("webkit", 0)], 70_000, false);
    expect(text).toContain("===== webapp smoke on chromium: passed in 60 s =====\nchromium output");
    expect(text).toContain("===== webapp smoke on webkit: passed in 60 s =====\nwebkit output");
    expect(text.split("\n").at(-1)).toBe("webapp smoke: chromium passed (60 s), webkit passed (60 s); 70 s for both, 120 s one after the other");
  });

  it("groups a passed run on GitHub Actions and leaves a failed run open with an error line", () => {
    const text = report([run("chromium", 0), run("webkit", 1, "FAIL     headers: boom\n")], 70_000, true);
    expect(text).toContain("::group::webapp smoke on chromium: passed in 60 s\nchromium output\n::endgroup::");
    expect(text).toContain("::error::webapp smoke on webkit: FAILED in 60 s\nFAIL     headers: boom");
    expect(text).not.toContain("::group::webapp smoke on webkit");
    expect(text.split("\n").at(-1)).toContain("webkit FAILED");
  });
});

describe("runAll", () => {
  it("starts both before either ends, and passes only when both pass", async () => {
    const events: string[] = [];
    const fake = (code: number) => async (browser: "chromium" | "webkit") => {
      events.push(`start ${browser}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
      events.push(`end ${browser}`);
      return run(browser, browser === "webkit" ? code : 0);
    };
    expect(await runAll([], fake(0), () => undefined)).toBe(true);
    expect(events.slice(0, 2).sort()).toEqual(["start chromium", "start webkit"]);
    expect(await runAll([], fake(1), () => undefined)).toBe(false);
  });

  it("runs a failed engine once more and passes when its second run passes", async () => {
    // runAll prints the GitHub Actions form on CI; this test reads the plain one.
    vi.stubEnv("GITHUB_ACTIONS", "false");
    const calls: string[] = [];
    let printed = "";
    const flaky = async (browser: "chromium" | "webkit") => {
      calls.push(browser);
      const code = browser === "chromium" && calls.filter((name) => name === "chromium").length === 1 ? 1 : 0;
      return run(browser, code, `${browser} run ${calls.length}\n`);
    };
    expect(await runAll([], flaky, (text) => (printed = text))).toBe(true);
    expect(calls.sort()).toEqual(["chromium", "chromium", "webkit"]);
    expect(printed).toContain("===== webapp smoke on chromium: first run FAILED in 60 s =====");
    expect(printed.split("\n").at(-1)).toContain("chromium passed on its second run (60 s)");
    expect(printed.split("\n").at(-1)).toContain("180 s one after the other");
  });

  it("fails an engine that fails both runs, and names it on GitHub Actions", () => {
    const text = report([{ ...run("chromium", 1, "second\n"), first: run("chromium", 1, "first\n") }, run("webkit", 0)], 130_000, true);
    expect(text).toContain("::warning::webapp smoke on chromium: the first run FAILED in 60 s, so it ran again\n::group::webapp smoke on chromium: first run\nfirst\n::endgroup::");
    expect(text).toContain("::error::webapp smoke on chromium: FAILED twice in 60 s\nsecond");
  });
});

describe("runEngine", () => {
  it("runs the script as a process of its own with its engine, keeps its output and exit code, and two of them overlap", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "smoke-all-"));
    dirs.push(dir);
    const script = path.join(dir, "child.mjs");
    writeFileSync(script, `const browser = process.argv.at(-1); console.log("out " + browser); console.error("err " + browser); await new Promise((r) => setTimeout(r, 400)); process.exitCode = browser === "webkit" ? 3 : 0;\n`);
    const started = performance.now();
    const [chromium, webkit] = await Promise.all([runEngine("chromium", ["--x"], script, []), runEngine("webkit", ["--x"], script, [])]);
    const wall = performance.now() - started;
    expect(chromium).toMatchObject({ browser: "chromium", code: 0 });
    expect(chromium.output).toContain("out chromium");
    expect(chromium.output).toContain("err chromium");
    expect(chromium.output).not.toContain("webkit");
    expect(webkit).toMatchObject({ browser: "webkit", code: 3 });
    expect(chromium.ms + webkit.ms).toBeGreaterThan(wall + 300);
  });
});
