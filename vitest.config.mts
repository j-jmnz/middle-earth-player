import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { configDefaults, defineConfig, type Plugin } from "vitest/config";

import { plannedSkip } from "./scripts/tools/test-green.ts";
import { greenStamp } from "./scripts/tools/test-green-reporter.ts";
import { heavyFirst } from "./scripts/tools/test-sequencer.ts";

const root = path.dirname(fileURLToPath(import.meta.url));

// The files that play many whole games, compile every component or spawn tools for each case.
// `pnpm test fast` (VITEST_FAST=1) leaves them out; `pnpm test` and CI run them, first and spread over the shards (scripts/tools/test-sequencer.ts).
const slowFiles = [
  "scripts/card-smoke/**",
  "src/play/compiler-*.test.ts",
  "src/campaign/fixtures.test.ts",
  // The standalone fixtures' replays and the Nightmare games, each split over shard files that run side by side.
  "src/campaign/fixtures-standalone-*.test.ts",
  "src/campaign/nightmare-games-*.test.ts",
  "src/play/choice/*-sheets.test.ts",
  // Spawns the scenario scaffold's CLI and tsrs for each case: about 35 s alone.
  "scripts/tools/scenario-new.test.ts",
  // Builds every playable scenario's start tables and each screen moment (one table each, no game played): one file, about 17 s alone, with no game to split into shards.
  "scripts/checks/caption-fit.test.ts",
];

// A plain run leaves out the game files whose inputs did not change since a green run here or on main (scripts/tools/test-green.ts): the config is loaded once per run, so the
// decision is made here and the one line goes to stderr. Watch mode, a file filter, -t, a run with CI set and every pnpm test tool that sets TEST_ALL_GAMES play everything.
// A shard run excludes nothing: the sequencer deals every file and then drops the skipped ones, so the shards cover the suite whatever each decided.
const green = plannedSkip(root, { env: process.env, argv: process.argv });
if (green.line) process.stderr.write(`${green.line}\n`);
const sharded = process.argv.some((arg) => /^--shard(=|$)/.test(arg));

function inlineSql(): Plugin {
  return {
    name: "inline-sql",
    enforce: "pre",
    load(id) {
      const filePath = id.split("?")[0] ?? id;
      if (!filePath.endsWith(".sql")) return null;
      return `export default ${JSON.stringify(fs.readFileSync(filePath, "utf8"))};`;
    },
  };
}

export default defineConfig({
  plugins: [inlineSql(), greenStamp()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(root, "src") },
      // The bot Worker imports resvg's module as a compiled `.wasm`, which Node cannot load; the one test that renders feeds the bytes itself (discord/card-test-assets.ts).
      { find: /^@resvg\/resvg-wasm\/index_bg\.wasm$/, replacement: path.resolve(root, "discord/wasm-stub.ts") },
      // The stats Worker's RPC class extends the runtime's WorkerEntrypoint, a module Node does not have (stats/workers-stub.ts).
      { find: /^cloudflare:workers$/, replacement: path.resolve(root, "stats/workers-stub.ts") },
    ],
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "scripts/**/*.test.ts",
      "desktop/**/*.test.ts",
      "accounts/**/*.test.ts",
      "rooms/**/*.test.ts",
      "stats/**/*.test.ts",
      "discord/**/*.test.ts",
      "webapp/**/*.test.ts",
      "test/**/*.test.ts",
    ],
    exclude: [...configDefaults.exclude, ...(process.env.VITEST_FAST ? slowFiles : []), ...(sharded ? [] : green.files)],
    passWithNoTests: true,
    // Most files import the effect list and data/; one module cache per worker loads them once instead of once per file.
    // A test that changes module state or the environment puts it back (vi.unstubAllEnvs, afterEach).
    isolate: false,
    // A stubbed global is put back after each file, whatever the file does.
    setupFiles: ["test/setup/restore-globals.ts"],
    // The main process only collects results, so every core runs a worker (the card smoke sweep is split for them).
    maxWorkers: "100%",
    // node:sqlite prints an ExperimentalWarning in each worker; it is noise in every agent's test output.
    execArgv: ["--disable-warning=ExperimentalWarning"],
    sequence: { sequencer: heavyFirst(slowFiles, undefined, () => (sharded ? green.files : [])) },
  },
});
