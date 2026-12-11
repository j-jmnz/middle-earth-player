// Rules: alep.faq-player-objectives (data/rules/entries.json); ledger lines 307021:A:1, 308011:A:1, 309050:A:1, 310084:A:1.
// The two branches of a player objective's opt-in question (effects/authored/families/player-objectives.ts): each names its cost and its result. The threat the card raises is read from the table now.
import type { Instruction } from "../../../catalog/boundary.ts";
import { frameScope, resolveAmount } from "../../../rules/interpret/amounts.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

/** "Raise your threat by 3 to opt in to Rods of the Five", "Place 1 threat token on Keep It Secret to opt in", "Stay out of Keep It Secret": null for any other Choose. */
export function objectiveBranchWords(choose: ChooseInstruction, optionId: string, game: ScenarioState, ctx: ReduceContext | undefined, card: string | null): string | null {
  const opt = choose.options.find((option) => option.id === "optIn");
  if (!opt || !opt.instructions.some((instruction) => instruction.verb === "OptIn") || !choose.options.some((option) => option.id === "stayOut")) return null;
  const name = card ?? "this objective";
  if (optionId === "stayOut") return `Stay out of ${name}`;
  const raise = opt.instructions.find((instruction): instruction is Extract<Instruction, { verb: "RaiseThreat" }> => instruction.verb === "RaiseThreat");
  if (!raise) return `Place 1 threat token on ${name} to opt in`;
  const seat = game.window?.kind === "choose" ? game.window.seat : game.activeSeat;
  const by = typeof raise.amount === "number" ? raise.amount : raise.amount == null ? 1 : ctx ? resolveAmount(game, raise.amount, frameScope(game, seat, null), ctx) : null;
  return `Raise your threat${by == null ? "" : ` by ${by}`} to opt in to ${name}`;
}

/** "Use Tower of Orthanc" and "Do not use Tower of Orthanc": the two branches of the question put before a player card's Doomed (families/player-objectives/shield.ts). Null for any other Choose. */
export function towerBranchWords(choose: ChooseInstruction, optionId: string, card: string | null): string | null {
  const shield = choose.options.find((option) => option.id === "shield");
  if (!shield || !shield.instructions.some((instruction) => instruction.verb === "ShieldOthers") || !choose.options.some((option) => option.id === "pass")) return null;
  return optionId === "pass" ? "Do not use Tower of Orthanc" : "Use Tower of Orthanc";
}

/** The sentence under the "Use Tower of Orthanc" row: who is immune, and to what. Null for any other branch. */
export function towerBranchDetail(choose: ChooseInstruction, optionId: string, card: string | null): string | null {
  const shield = choose.options.find((option) => option.id === "shield");
  if (optionId !== "shield" || !shield || !shield.instructions.some((instruction) => instruction.verb === "ShieldOthers")) return null;
  return `All other players and the cards they control are immune to ${card ?? "this card"} and its Doomed keyword.`;
}
