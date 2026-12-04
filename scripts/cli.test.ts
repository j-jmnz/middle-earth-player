// The package scripts' dispatcher (scripts/cli.ts): every group a package script names exists, every step's file is on
// disk, and a group's arguments pick the command they name or fall back to the group's `all`.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GROUPS, resolve, scriptPath, takeAllGames } from "./cli.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const scripts = (JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;

describe("scripts/cli.ts", () => {
  it("has a group for every package script that calls it, and a package script for every group", () => {
    const called = Object.entries(scripts).flatMap(([name, command]) => {
      const match = /^node scripts\/cli\.ts (\S+)$/.exec(command);
      return match ? [[name, match[1]]] : [];
    });
    expect(called.every(([name, group]) => name === group)).toBe(true);
    expect(called.map(([, group]) => group).sort()).toEqual(Object.keys(GROUPS).sort());
  });

  it("runs only files that exist", () => {
    const files = Object.values(GROUPS).flatMap((commands) => Object.values(commands).flatMap((command) => command.steps.map(scriptPath)));
    const missing = files.filter((file) => !existsSync(file));
    expect(missing).toEqual([]);
  });

  it("turns `pnpm test --all-games` into TEST_ALL_GAMES and keeps it from vitest", () => {
    expect(takeAllGames("test", ["--all-games", "--shard=1/8"])).toEqual({ args: ["--shard=1/8"], allGames: true });
    expect(takeAllGames("test", ["fast"])).toEqual({ args: ["fast"], allGames: false });
    expect(takeAllGames("data", ["--all-games"])).toEqual({ args: ["--all-games"], allGames: false });
  });

  it("starts every test tool that picks its own files with TEST_ALL_GAMES, so none skips a game file (scripts/tools/test-green.ts)", () => {
    for (const name of ["cost", "lines", "scenario", "reached", "pins"]) {
      const steps = resolve("test", [name])?.command.steps ?? [];
      expect(steps.length, name).toBeGreaterThan(0);
      for (const step of steps) expect(step.env?.TEST_ALL_GAMES, name).toBe("1");
    }
  });

  it("picks the named command and passes the rest on", () => {
    expect(resolve("data", ["build", "--verbose"])).toEqual({ command: GROUPS["data"]?.["build"], rest: ["--verbose"] });
    expect(resolve("doc", ["section", "brief", "Core round"])?.rest).toEqual(["brief", "Core round"]);
  });

  it("runs every pack `pnpm assets` names, in order, and passes the arguments after them on", () => {
    const assets = GROUPS["assets"] ?? {};
    const resolved = resolve("assets", ["catalog", "canvaskit", "pdfjs", "--optional"]);
    expect(resolved?.command.steps).toEqual([...(assets["catalog"]?.steps ?? []), ...(assets["canvaskit"]?.steps ?? []), ...(assets["pdfjs"]?.steps ?? [])]);
    expect(resolved?.rest).toEqual(["--optional"]);
    expect(resolve("assets", ["canvaskit"])?.command.steps).toEqual(assets["canvaskit"]?.steps);
  });

  it("falls back to the group's all, with every argument, and has nothing for a group without one", () => {
    expect(resolve("test", ["src/foo.test.ts", "-t", "x"])).toEqual({ command: GROUPS["test"]?.["all"], rest: ["src/foo.test.ts", "-t", "x"] });
    expect(resolve("assets", ["--optional"])).toEqual({ command: GROUPS["assets"]?.["all"], rest: ["--optional"] });
    expect(resolve("test", ["all"])?.rest).toEqual(["all"]);
    expect(resolve("data", [])).toBeNull();
    expect(resolve("data", ["bogus"])).toBeNull();
    expect(resolve("nope", ["build"])).toBeNull();
  });
});
