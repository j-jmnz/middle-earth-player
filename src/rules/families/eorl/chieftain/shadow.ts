// Rules: rr.step-6-2, rr.step-6-4-2, rr.shadow-effects (data/rules/entries.json); ledger line 306182:A:2.
// "Turn a shadow card dealt to an enemy faceup." (docs/brief.md, Blood in the Isen player card readings). The card stays dealt to the enemy; turning it faceup resolves nothing: its shadow effect resolves when the enemy attacks, in the order the first player chooses (rr.step-6-4-2).
import type { Instruction } from "../../../../catalog/boundary.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { shadowCards } from "../../../core/zones.ts";
import type { Focus } from "../../index.ts";

type TurnFaceup = Extract<Instruction, { verb: "TurnShadowFaceup" }>;

/** TurnShadowFaceup: the first facedown shadow card of the enemy, or the one dealt last, shows its face; nothing when it is already faceup or the enemy holds none. */
export function turnShadowFaceup(state: ScenarioState, instruction: TurnFaceup, focus: Focus): ScenarioState {
  const enemyId = refCard(state, instruction.target, frameScope(state, focus.seat, focus.sourceId));
  const dealt = shadowCards(enemyId ? state.cards[enemyId] : undefined);
  const id = instruction.which === "last" ? dealt.at(-1) : dealt.find((card) => state.cards[card]?.face === "down");
  return id != null && state.cards[id]?.face === "down" ? updateCard(state, id, { face: "up" }) : state;
}
