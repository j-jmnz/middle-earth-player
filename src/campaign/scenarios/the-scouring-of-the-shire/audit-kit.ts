// Rules: rr.step-3-4, rr.quest-advancement (data/rules/entries.json). The round helper the audit files of The Scouring of the Shire share (audit-6.test.ts, audit-7.test.ts).
import { idOf, legalIntents, send, start, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";

/**
 * The round is played from the layout's phase (Planning) to the end of the quest phase: the first player chooses `current` (the main quest when absent) when asked, the heroes of each seat (or `commit`) commit, `use` names
 * the Responses taken when offered, and the other choices take `pick`. `stopAtCommit` stops at the commit window.
 */
export function questRound(made: LayoutTable, options: { current?: string; commit?: readonly string[]; pick?: (state: ScenarioState) => string; use?: readonly string[]; stopAtCommit?: true } = {}): ScenarioState {
  let run = start(syncConstants(made.state, made.ctx));
  const committed = new Set<number>();
  for (let guard = 0; guard < 80 && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const state = run.state;
    if (state.phase !== "Planning" && state.phase !== "Quest" && state.window?.kind !== "choose") break;
    if (state.window?.kind === "choose") {
      const wanted = options.current ? state.window.options.find((id) => codeOf(state, id) === options.current) : undefined;
      const main = state.window.options.includes("main") && options.current == null ? "main" : undefined;
      run = send(run, { type: "Choose", optionId: wanted ?? main ?? options.pick?.(state) ?? state.window.options[0] ?? "" }, made.ctx);
      continue;
    }
    const intents = legalIntents(state, made.ctx);
    const response = intents.find((intent) => intent.type === "Trigger" && options.use?.includes(intent.effectId) === true);
    if (response) {
      run = send(run, response as PlayerIntent, made.ctx);
      continue;
    }
    const commit = intents.find((intent) => intent.type === "Commit");
    if (commit && options.stopAtCommit) break;
    if (commit && !committed.has(state.activeSeat)) {
      committed.add(state.activeSeat);
      const own = options.commit ? options.commit.map((code) => idOf(made.state, code)).filter((id) => state.cards[id]?.controller === state.activeSeat) : [...(state.seats[state.activeSeat]?.heroes ?? [])];
      if (own.length > 0) {
        run = send(run, { type: "Commit", cardIds: own }, made.ctx);
        continue;
      }
    }
    const pass = intents.find((intent) => intent.type === "Pass");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  return run.state;
}
