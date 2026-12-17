// Rules: alep.multiple-stages, alep.west-and-east (data/rules/entries.json); ledger lines 502001:A:1, 502002:B:1 (docs/scenarios/alep-standalone-scenarios/the-siege-of-erebor.md, Table). The words of the stage choice that opens each round (the engine's own Choose,
// families/alep-standalone/siege/choose.ts): the sheet says what the choice is, and each row names a stage with its main quest's damage, its threat, its players and where it lies. Nothing here changes a number.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { stageFacts } from "../../readouts/standalone-scenarios/erebor.ts";
import { seatWord } from "../../readouts/standalone-scenarios/erebor-words.ts";

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

/** Whether the Choose is the round's stage choice: every option sets the stage of the player. */
export const isStageChoice = (choose: ChooseInstruction): boolean => choose.options.length > 0 && choose.options.every((option) => option.instructions.length === 1 && option.instructions[0]?.verb === "SetStage");

// With an odd number of stages one lies in the middle; with an even number the two next to the middle are west and east of it.
const side = (at: number, count: number): string => (at === 0 ? "westmost" : at === count - 1 ? "eastmost" : at * 2 === count - 1 ? "in the middle" : at * 2 < count - 1 ? "west of the middle" : "east of the middle");

/** The sentence over the sheet, or null for another Choose. */
export function stageChoiceNote(choose: ChooseInstruction, game: ScenarioState): string | null {
  if (!game.siege || !isStageChoice(choose)) return null;
  const mate = game.seatCount > 1 ? " The other player chooses too, and may choose the same stage." : "";
  return `Round ${game.round}: choose the stage you are at for this round. You quest, fight and travel there, and you see only its staging area and active location. The stages run west (Erebor) to east.${mate}`;
}

/** The row for a stage: its name and stage number, and where it lies among the stages in play. */
export function stageChoiceRow(choose: ChooseInstruction, optionId: string, game: ScenarioState, ctx: ReduceContext, nameOf: (code: string) => string): { label: string; detail: string } | null {
  if (!game.siege || !isStageChoice(choose)) return null;
  const all = stageFacts(game, ctx, nameOf);
  const at = all.findIndex((one) => one.quest === optionId);
  const one = all[at];
  if (!one) return null;
  const two = game.seatCount > 1;
  const here = one.players.length > 0 ? one.players.map((seat) => seatWord(seat, two)).join(", ") : "no player";
  const damage = one.limit == null ? String(one.damage) : `${one.damage}/${one.limit}`;
  return { label: `${one.name} (stage ${one.num}, ${side(at, all.length)})`, detail: `${damage} damage · ${one.threat} threat · ${here}` };
}
