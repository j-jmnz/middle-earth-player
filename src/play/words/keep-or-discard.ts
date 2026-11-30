// Rules: rr.forced, rr.cancel (data/rules/entries.json); ledger line 131010:A:2.
//
// A Forced effect that discards its own card unless its controller pays to cancel it ("Forced: At the end of the refresh phase, discard Gandalf from play. You may
// raise your threat by 2 to cancel this effect."): a Choose of two options, one that only discards the card and one that pays. Each row says what it does to the
// card, so the cost does not read as an effect of its own. The paid cancel of an encounter card's own effect is a cancel offer instead (play/choice/cancel-sheet.ts).
import type { Instruction } from "../../catalog/boundary.ts";

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;
type Option = ChooseInstruction["options"][number];

const discardsSelf = (option: Option): boolean => option.instructions.length === 1 && option.instructions[0]?.verb === "Discard" && option.instructions[0].target?.kind === "self";

// The option that pays, when the Choose is "discard this card, or pay to keep it": exactly two options, one only the discard.
function keepOption(choose: ChooseInstruction): Option | null {
  if (choose.options.length !== 2) return null;
  const [first, second] = choose.options;
  if (!first || !second) return null;
  if (discardsSelf(first) && !second.instructions.some((instruction) => instruction.verb === "Discard")) return second;
  if (discardsSelf(second) && !first.instructions.some((instruction) => instruction.verb === "Discard")) return first;
  return null;
}

/** The row of a keep-or-discard Choose: "Raise your threat by 2 to keep Gandalf in play", "Discard Gandalf". Null for any other Choose. `cost` words the paying option's instructions. */
export function keepBranchWords(choose: ChooseInstruction, optionId: string, card: string, cost: (instructions: readonly Instruction[]) => string): string | null {
  const keep = keepOption(choose);
  if (!keep) return null;
  return optionId === keep.id ? `${cost(keep.instructions)} to keep ${card} in play` : `Discard ${card}`;
}

/** The note of a keep-or-discard Choose, or null for any other Choose. */
export function keepChooseNote(choose: ChooseInstruction, card: string | null): string | null {
  if (!keepOption(choose)) return null;
  const name = card ?? "This card";
  return `${name} is discarded now. You may pay to cancel this effect and keep ${name} in play.`;
}
