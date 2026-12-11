// Rules: rr.attachment-cards, rr.response (data/rules/entries.json); ledger line 307003:A:2.
// The verbs src/catalog/families/shire.ts adds: Goldberry's Song event that becomes an attachment (event.ts).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus, RulesFamily } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { attachSubjectEvent } from "./event.ts";
import { shirePickMatches } from "./pick.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, _steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "AttachSubjectEvent":
      return attachSubjectEvent(state, focus, ctx);
    default:
      return null;
  }
}

export const manifest: RulesFamily = { name: "shire", verbs: ["AttachSubjectEvent"], run, pick: (state, id, spec, at, ctx) => shirePickMatches(state, id, spec, at, ctx) };
