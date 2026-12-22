// What one Fell Summer part may say in the choice sheets, each optional and null for what is not its own.
import type { Instruction } from "../../../catalog/boundary.ts";

export type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

export type FellPlayerWords = {
  /** The label of a Choose branch. */
  readonly branch?: (choose: ChooseInstruction, optionId: string, card: string | null) => string | null;
  /** The sentence under a row whose label is short. */
  readonly detail?: (choose: ChooseInstruction, optionId: string) => string | null;
  /** A verb of the part inside a sentence ("trigger its Last Gasp effect"). */
  readonly verb?: (instruction: Instruction) => string | null;
};
