import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { parseArgs } from "../../cli-args.ts";
import { splitCodes } from "../../codes.ts";
import { runScript, type Log } from "../../log.ts";
import { PLAYABLE_SCENARIOS } from "../../../src/campaign/playable.ts";
import { loadRulings, rulingsByCard } from "../rulings/store.ts";
import { loadRenderEnv, renderCodes, renderScenario, type Rendered } from "./render/scenario.ts";

// Usage: pnpm effects render <scenario-id | code,code,... | code code ...> [--out <file>] [--all-dealt] [--checks] [--rulings]
//        pnpm effects render --all [--out <dir>]
// Prints each card's printed ledger lines with the effect records that name them rendered as plain English beneath, so a reader (the reading-judge agent,
// `.claude/agents/reading-judge.md`) checks each record against the line it implements. A piece with no template prints as compact JSON.
// --checks prints under each printed line the checks that apply to it (render/checks.ts: a tag and a question for each fault kind of docs/agents/effect-authoring.md, Readings the review catches),
// which the reading judge answers; the snapshots are rendered without it.
// --rulings (and --checks) prints under each card the designer rulings that name it, each item whole (scripts/data/rulings/store.ts): a reading is checked against the full answer.
// A scenario id renders the cards that have a record in src/effects/authored/<scenario-id>.ts; --all-dealt renders every card the scenario deals.
// --all renders every scenario in src/campaign/playable.ts. Without --out it prints them one after another under a `# scenario <id>` heading; with --out <dir> it writes <dir>/<id>.txt for each, which is
// how a diff of a shared-template change is read: the committed snapshots under scripts/data/effects/render/snapshots/ are compared by render/snapshots.test.ts, and
// `pnpm effects render --all --out scripts/data/effects/render/snapshots` refreshes them (review the diff, then commit).

const USAGE = "Usage: effects render <scenario-id | code,code,... | code code ...> [--out <file>] [--all-dealt] [--checks] [--rulings]  |  effects render --all [--out <dir>] [--checks] [--rulings]";

async function main(log: Log): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2), USAGE, { flags: ["all", "all-dealt", "checks", "rulings"], spaced: ["out"] });
  if (parsed.help) return log.info(USAGE);
  const out = parsed.flags.get("out") ?? undefined;
  const targets = parsed.positional;
  const checks = parsed.flags.has("checks");
  const env = checks || parsed.flags.has("rulings") ? { ...loadRenderEnv(), rulings: rulingsByCard(loadRulings()) } : loadRenderEnv();

  if (parsed.flags.has("all")) {
    if (targets.length > 0) throw new Error(USAGE);
    const results: [string, Rendered][] = [];
    for (const id of PLAYABLE_SCENARIOS) results.push([id, await renderScenario(env, id, false, log, checks)]);
    if (out) {
      mkdirSync(path.resolve(out), { recursive: true });
      for (const [id, rendered] of results) writeFileSync(path.join(out, `${id}.txt`), rendered.text);
      log.info(`wrote ${results.length} files to ${out}`);
    } else process.stdout.write(results.map(([id, rendered]) => `# scenario ${id}\n\n${rendered.text}`).join("\n"));
    log.info(`${results.reduce((sum, [, rendered]) => sum + rendered.tally.template, 0)} pieces by template, ${results.reduce((sum, [, rendered]) => sum + rendered.tally.json, 0)} as JSON`);
    return;
  }

  const pieces = splitCodes(targets);
  if (pieces.length === 0) throw new Error(USAGE);
  const rendered = pieces.every((piece) => env.byCode.has(piece)) ? renderCodes(env, pieces, new Map(), [], checks) : await renderScenario(env, pieces[0] ?? "", parsed.flags.has("all-dealt"), log, checks);
  if (out) {
    mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    writeFileSync(out, rendered.text);
    log.info(`wrote ${out}`);
  } else process.stdout.write(rendered.text);
  log.info(`${rendered.tally.template} pieces by template, ${rendered.tally.json} as JSON`);
}

runScript("effects:render", main);
