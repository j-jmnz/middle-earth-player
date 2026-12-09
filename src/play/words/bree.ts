// Rules: rr.the-word-choose (data/rules/entries.json). What the choices of The Gap of Rohan's player cards ask (303071 to 303083; fan-made).
import type { Instruction } from "../../catalog/boundary.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { topFrame } from "../../rules/windows/windows.ts";

/**
 * A Stout Heart's answer (303081:A:1): the hero the attack damaged pays 1 resource from its pool, the hero the running effect holds as the other card. Null for any other option.
 */
export function breeBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string): string | null {
  const first = choose.options.find((option) => option.id === optionId)?.instructions[0];
  if (first?.verb !== "PickOther") return null;
  const data = topFrame(game)?.data;
  const hero = data?.kind === "effect" && data.other ? name(data.other) : "the damaged hero";
  return `Pay 1 resource from ${hero} to lower your threat by 3`;
}
