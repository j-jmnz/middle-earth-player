import { FEATS, TIERS, type Feat } from "../../src/campaign/feats/catalogue.ts";
import { renderFeat } from "../../src/campaign/feats/render.ts";
import { parseArgs } from "../cli-args.ts";
import { runScript, type Log } from "../log.ts";

// Usage: pnpm feats render [feat-id | tier ...]
// Prints each feat's condition as English (src/campaign/feats/render.ts), the way `pnpm effects render` prints a record, under the feat's own description. A test
// (src/campaign/feats/catalogue.test.ts) fails when the two differ, and this marks each that does with DRIFT so the words and the logic can be read side by side.
const USAGE = "Usage: feats render [feat-id | tier ...]   (tiers: stone, silver, gold, nightmare, slayer, kindred, progression, multiplayer, mithril)";

function chosen(words: readonly string[]): readonly Feat[] {
  if (words.length === 0) return FEATS;
  const unknown = words.filter((word) => !TIERS.some((tier) => tier === word) && !FEATS.some((feat) => feat.id === word));
  if (unknown.length > 0) throw new Error(`No feat or tier named ${unknown.join(", ")}.\n${USAGE}`);
  return FEATS.filter((feat) => words.includes(feat.id) || words.includes(feat.tier));
}

function main(log: Log): void {
  const parsed = parseArgs(process.argv.slice(2), USAGE);
  if (parsed.help) return log.info(USAGE);
  const lines: string[] = [];
  for (const feat of chosen(parsed.positional)) {
    const english = renderFeat(feat);
    lines.push(`${feat.tier} ${feat.id}: ${feat.name}`, `  description: ${feat.description}`, `  condition:   ${english}${english === feat.description ? "" : "   DRIFT"}`, `  ${JSON.stringify(feat.condition)}${feat.multiplier === 1 ? "" : ` x ${feat.multiplier}`}`, "");
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

void runScript("feats:render", main);
