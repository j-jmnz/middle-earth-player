// Rules: alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md. The alep-standalone family: the Sharkey deck (sharkey.ts, sharkey-cancel.ts), Roused Hobbits' attach (rouse.ts) and the stage
// capped by the tokens on Saruman (token-cap.ts). The core calls the hooks (interpret/family-hooks.ts), not this file by name.
import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { RulesFamily } from "../../interpret/family-manifest.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { attachToEngagedEnemy } from "./rouse.ts";
import { buildSecondDeck, revealFromDeck } from "./sharkey.ts";

export function run(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "BuildSecondDeck":
      return buildSecondDeck(state, instruction, ctx);
    case "RevealFromDeck":
      return revealFromDeck(state, instruction, ctx, steps);
    case "AttachToEngagedEnemy":
      return attachToEngagedEnemy(state, instruction, focus, ctx, steps);
    default:
      return null;
  }
}

export const manifest: RulesFamily = {
  name: "alep-standalone",
  verbs: ["BuildSecondDeck", "RevealFromDeck", "AttachToEngagedEnemy"],
  run,
};
