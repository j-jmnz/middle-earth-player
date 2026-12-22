// Rules: rr.first-player, dwd.cave-torch-the-long-dark, rr.travel (data/rules/entries.json); ledger lines 03064:A:1, 03067:A:1, 901809:A:2 (docs/scenarios/dwarrowdelf/into-the-pit.md, Into the Pit, The Seventh Level, Shadow and Flame).
// A Setup line that has the first player pick among the heroes of every player ("have the first player attach Cave Torch to a hero of his choice"): the sheet of that pick names the owner on each row, as a pick that spans seats does
// in the side quest games (`seatedRows`, read by choice/sheet-parts.ts seatedLabel). Absent when the game deals no such Setup line (every other scenario).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";

// An instruction, or one inside it (a nested list, or an option of a Choose), that picks a hero of any player, for `who` when given.
const picksAnyHero = (instruction: Instruction, who?: "firstPlayer"): boolean =>
  (instruction.verb === "Pick" && instruction.pick.type === "hero" && instruction.pick.control === "any" && (who == null || instruction.pick.who === who)) ||
  ("instructions" in instruction && Array.isArray(instruction.instructions) && (instruction.instructions as readonly Instruction[]).some((inner) => picksAnyHero(inner, who))) ||
  ("options" in instruction && Array.isArray(instruction.options) && (instruction.options as readonly { instructions: readonly Instruction[] }[]).some((option) => option.instructions.some((inner) => picksAnyHero(inner, who))));

// A When Revealed that has the first player pick a hero of any player to attach the card to (an `attachable` pick: Cursed Burden, 903207:A:2; docs/scenarios/the-ring-maker/the-three-trials.md, Nightmare).
const attachesToAnyHero = (instruction: Instruction): boolean => instruction.verb === "Pick" && instruction.pick.type === "hero" && instruction.pick.control === "any" && instruction.pick.who === "firstPlayer" && instruction.pick.attachable != null;

/** Notes `seatedRows` when a dealt card's Setup record says so (`seatedRows` on an instruction), picks a hero of any player for the first player (also inside a Choose option) and attaches something to it, or its Travel record has each player pick a hero of any player, or its When Revealed has the first player pick a hero of any player to attach it to. */
export function markSeatedRows(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (state.seatCount < 2) return state;
  const dealt = new Set(Object.values(state.cards).map((card) => card.code));
  const seated = ctx.effects.some((effect) => effect.timing === "setup" && dealt.has(effect.cardCode) && effect.instructions.some((instruction) => picksAnyHero(instruction, "firstPlayer")));
  const travelling = ctx.effects.some((effect) => effect.timing === "travel" && dealt.has(effect.cardCode) && effect.instructions.some((instruction) => picksAnyHero(instruction)));
  const attaching = ctx.effects.some((effect) => effect.timing === "whenRevealed" && dealt.has(effect.cardCode) && effect.instructions.some(attachesToAnyHero));
  const said = ctx.effects.some((effect) => effect.timing === "setup" && dealt.has(effect.cardCode) && effect.instructions.some((instruction) => "seatedRows" in instruction && instruction.seatedRows === true));
  return said || seated || travelling || attaching ? { ...state, seatedRows: true } : state;
}
