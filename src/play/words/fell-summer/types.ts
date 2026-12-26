// What one Fell Summer part may say in the choice sheets, each optional and null for what is not its own.
import type { Instruction } from "../../../catalog/boundary.ts";

export type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

/** `labels`: the rows that are no card, by option id ("none"). */
export type FellPick = { readonly verb: string; readonly prompt: string; readonly labels?: Readonly<Record<string, string>> };

export type FellPlayerWords = {
  /** The label of a Choose branch. */
  readonly branch?: (choose: ChooseInstruction, optionId: string, card: string | null) => string | null;
  /** The sentence under a row whose label is short. */
  readonly detail?: (choose: ChooseInstruction, optionId: string) => string | null;
  /** The sentence over a Pick the plain chain would leave bare; `next` is the instruction after it. */
  readonly pick?: (pick: Instruction, next: Instruction | undefined) => FellPick | null;
  /** A verb of the part inside a sentence ("trigger its Last Gasp effect"). */
  readonly verb?: (instruction: Instruction) => string | null;
};
