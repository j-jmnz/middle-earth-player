// Rules: rr.discard-pile-and-victory-display, rr.cost (data/rules/entries.json). The branches of Wandering Spirit's Action (304107:A:2): how far it moves in the discard pile, and whether it pays to put the ally beside it into play.
import type { Instruction } from "../../catalog/boundary.ts";

/** The row of a branch of Wandering Spirit's two questions, or null when the choice is not one of them. */
export function havensBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string): string | null {
  const option = choose.options.find((entry) => entry.id === optionId);
  const first = option?.instructions[0];
  if (first?.verb === "ShiftInDiscard") return `Move it ${first.steps > 0 ? "up" : "down"} ${Math.abs(first.steps)} card${Math.abs(first.steps) === 1 ? "" : "s"} in your discard pile`;
  const pays = option?.instructions.find((instruction) => instruction.verb === "SpendResources");
  if (pays?.verb === "SpendResources" && option?.instructions.some((instruction) => instruction.verb === "MoveCard" && instruction.to === "removed")) return `Spend ${pays.amount} ${pays.sphere ? `${pays.sphere[0]?.toUpperCase()}${pays.sphere.slice(1)} ` : ""}resource to put the ally beside it into play`;
  if (option?.instructions.length === 0 && choose.options.some((entry) => entry.instructions.some((instruction) => instruction.verb === "MoveCard" && instruction.to === "removed"))) return "Keep it in your discard pile";
  // Legacy of Gondolin (304110:A:3): the card stays in play on the draw, so the row says only what it draws.
  if (first?.verb === "Draw" && option?.instructions.length === 1 && typeof first.amount === "number" && choose.options.some((entry) => entry.instructions.some((instruction) => instruction.verb === "Discard" && instruction.target.kind === "self"))) return `Draw ${first.amount} card${first.amount === 1 ? "" : "s"}`;
  return null;
}
