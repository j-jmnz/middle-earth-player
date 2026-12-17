// What every JavaScript engine runs in the cross-engine check (scripts/checks/engine-digests.ts): a recorded game replayed intent by intent, one line for each
// table, `<online digest> <digest of the intents the engine offers>`. The same file runs in Node and, bundled, in a browser page or Hermes, so it imports no
// Node module. Pure.
import { onlineDigest, valueDigest } from "../../../src/rules/engine/online-digest.ts";
import type { Effect } from "../../../src/catalog/boundary.ts";
import type { PrintedCard } from "../../../src/rules/core/printed.ts";
import { legalIntents, reduce, startScenario, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";
import type { StartScenario } from "../../../src/rules/setup/setup.ts";

/** A game as plain JSON: its start, the cards it is dealt and the intents the reducer accepted, with the records that are not the authored ones. */
export type RecordedGame = { name: string; start: StartScenario; cards: readonly (readonly [string, PrintedCard])[]; extraEffects: readonly Effect[]; intents: readonly PlayerIntent[] };

function line(state: ScenarioState, ctx: ReduceContext): string {
  return `${onlineDigest(state)} ${valueDigest(legalIntents(state, ctx))}`;
}

/** The lines of one game: the table after the start, then after each intent. A refused intent ends the trace with `refused`. */
export function traceGame(game: RecordedGame, authored: readonly Effect[]): string[] {
  const ctx: ReduceContext = { effects: [...authored, ...game.extraEffects], cards: new Map(game.cards) };
  let state = startScenario(game.start, ctx);
  const lines = [line(state, ctx)];
  for (const intent of game.intents) {
    const result = reduce(state, intent, ctx);
    if (!result.ok) {
      lines.push(`refused ${result.reason}`);
      break;
    }
    state = result.state;
    lines.push(line(state, ctx));
  }
  return lines;
}
