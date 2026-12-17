// The same result on every runtime (docs/architecture.md, Engine). Plays seeded random-intent games of some playable scenarios in Node (V8), records
// each game, then replays it on every engine asked for and compares, intent by intent, the online digest of the table (src/rules/engine/online-digest.ts) and a digest of the intents the engine
// offers. Node (V8) is the reference. Chromium (V8), WebKit (JavaScriptCore) and Firefox (SpiderMonkey) run the bundled engine in a Playwright page; Hermes runs it with the binary named by HERMES_BIN
// (a build of the `hermes` shell). An engine that is not installed is reported as skipped. A difference prints the first intent where an engine leaves the reference.
//
// Usage: pnpm test engines [--engines=node,chromium,webkit,firefox,hermes] [--scenarios=<id>,...] [--games=<n>] [--steps=<n>]
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { build } from "esbuild";
import { firefox, webkit, type Browser } from "playwright";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { EFFECTS } from "../../src/effects/index.ts";
import type { Effect } from "../../src/catalog/boundary.ts";
import { describeError, runScript, type Log } from "../log.ts";
import { launchChromium } from "../browser/chromium.ts";
import { recordGame } from "../card-smoke/encounter-games.ts";
import { encounterWorld } from "../card-smoke/encounter-world.ts";

import { traceGame, type RecordedGame } from "./engine-digests/trace.ts";

const ALL_ENGINES = ["node", "chromium", "webkit", "firefox", "hermes"] as const;
type EngineName = (typeof ALL_ENGINES)[number];
type Traces = string[][];

const flag = (args: readonly string[], name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

// Scenarios spread over the playable list, so the cards, the sea family and the sorts that name titles are not all from one box.
function defaultScenarios(): string[] {
  const list = PLAYABLE_SCENARIOS;
  return [0, 0.35, 0.7, 1].map((at) => list[Math.min(list.length - 1, Math.floor(at * list.length))]!).filter((id, index, all) => all.indexOf(id) === index);
}

async function recordGames(scenarios: readonly string[], games: number, steps: number, log: Log): Promise<RecordedGame[]> {
  const recorded: RecordedGame[] = [];
  const authored = new Set<Effect>(EFFECTS as readonly Effect[]);
  for (const id of scenarios) {
    const world = await encounterWorld(id);
    for (let number = 0; number < games; number += 1) {
      const record = recordGame(world, number);
      if (!record.start) continue;
      recorded.push({
        name: `${id}#${number}`,
        start: record.start,
        cards: [...record.ctx.cards],
        extraEffects: record.ctx.effects.filter((effect) => !authored.has(effect)),
        intents: record.intents.slice(0, steps),
      });
    }
    log.info(`recorded ${id}`);
  }
  // The cases cross to a page and a binary as JSON: the reference reads the same copy.
  return JSON.parse(JSON.stringify(recorded)) as RecordedGame[];
}

async function bundle(dir: string): Promise<string> {
  const outfile = path.join(dir, "engine.js");
  await build({ entryPoints: [path.join(import.meta.dirname, "engine-digests/entry.ts")], bundle: true, outfile, format: "iife", platform: "browser", target: "es2019", logLevel: "error", define: { "process.env.NODE_ENV": '"production"' } });
  return outfile;
}

async function inBrowser(name: "chromium" | "webkit" | "firefox", script: string, games: readonly RecordedGame[]): Promise<Traces> {
  let browser: Browser;
  if (name === "chromium") browser = await launchChromium();
  else {
    const kind = name === "webkit" ? webkit : firefox;
    if (!existsSync(kind.executablePath())) throw new Missing(`${name} (run \`pnpm exec playwright install ${name}\`)`);
    browser = await kind.launch();
  }
  try {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><title>engine</title>");
    await page.addScriptTag({ content: script });
    return await page.evaluate((cases) => (globalThis as unknown as { engineTrace: (games: unknown) => string[][] }).engineTrace(cases), games);
  } finally {
    await browser.close();
  }
}

function inHermes(dir: string, script: string, games: readonly RecordedGame[]): Traces {
  const binary = process.env.HERMES_BIN;
  if (!binary || !existsSync(binary)) throw new Missing("hermes (set HERMES_BIN to a `hermes` shell binary)");
  const file = path.join(dir, "hermes.js");
  writeFileSync(file, `var globalThis = this;\n${script}\nprint(JSON.stringify(globalThis.engineTrace(${JSON.stringify(games)})));\n`);
  return JSON.parse(execFileSync(binary, [file], { encoding: "utf8", maxBuffer: 1 << 30 }).trim()) as Traces;
}

class Missing extends Error {}

// The first place an engine leaves the reference: the game, the intent number and both lines.
function firstDifference(games: readonly RecordedGame[], reference: Traces, other: Traces): string | null {
  for (const [at, game] of games.entries()) {
    const want = reference[at] ?? [];
    const got = other[at] ?? [];
    for (let step = 0; step < Math.max(want.length, got.length); step += 1) {
      if (want[step] !== got[step]) return `${game.name}, after intent ${step}${step > 0 ? ` (${JSON.stringify(game.intents[step - 1])})` : " (the start)"}: reference ${want[step] ?? "none"}, got ${got[step] ?? "none"}`;
    }
  }
  return null;
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const engines = (flag(args, "engines")?.split(",") ?? [...ALL_ENGINES]) as EngineName[];
  const bad = engines.filter((name) => !ALL_ENGINES.includes(name));
  if (bad.length > 0) throw new Error(`Unknown engine ${bad.join(", ")}: ${ALL_ENGINES.join(", ")}`);
  const scenarios = flag(args, "scenarios")?.split(",") ?? defaultScenarios();
  const games = await recordGames(scenarios, Number(flag(args, "games") ?? 4), Number(flag(args, "steps") ?? 300), log);
  const reference = games.map((game) => traceGame(game, EFFECTS as readonly Effect[]));
  const steps = reference.reduce((sum, trace) => sum + trace.length, 0);
  log.info(`reference (node, V8): ${games.length} games, ${steps} digests`);
  if (reference.some((trace) => trace.some((entry) => entry.startsWith("refused")))) throw new Error("A recorded intent was refused in the reference run");
  const dir = mkdtempSync(path.join(tmpdir(), "engine-digests-"));
  const ran = ["node"];
  const skipped: string[] = [];
  let different = 0;
  try {
    const script = readFileSync(await bundle(dir), "utf8");
    for (const name of engines.filter((one) => one !== "node")) {
      try {
        const traces = name === "hermes" ? inHermes(dir, script, games) : await inBrowser(name, script, games);
        const diff = firstDifference(games, reference, traces);
        ran.push(name);
        if (diff) {
          different += 1;
          log.error(`${name}: DIFFERENT, ${diff}`);
        } else log.info(`${name}: the same ${steps} digests`);
      } catch (error) {
        if (error instanceof Missing) {
          skipped.push(name);
          log.warn(`${name}: not installed, skipped (${error.message})`);
        } else throw new Error(`${name}: ${describeError(error)}`);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  log.notice(`engines run: ${ran.join(", ")}; skipped: ${skipped.length > 0 ? skipped.join(", ") : "none"}`);
  if (different > 0) throw new Error(`${different} engine${different === 1 ? "" : "s"} gave other digests than Node`);
}

void runScript("engine-digests", main);
