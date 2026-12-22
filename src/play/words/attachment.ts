// The words of the attachments family's verbs (src/catalog/families/attachments.ts) inside a choice: what a branch of a Choose
// does ("Heal up to 5 damage from among characters you control") and what a step-by-step choice asks for.
import type { Instruction, InstructionOf } from "../../catalog/boundary.ts";

type AttachmentVerb = InstructionOf<| "PlayInto"
      | "AttachSourceTo"
      | "Guarded"
      | "GuardWith"
      | "HealAmong"
      | "ChooseAttackers"
      | "QuestProgressFirst"
      | "PlaceBeforeActive"
      | "AttachToDial"
      | "DetachFromDial">;

function amountWords(amount: unknown): string {
  return typeof amount === "number" ? String(amount) : "X";
}

/** One of the attachments family's instructions in words, or null when it is not one of them. */
export function attachmentWords(instruction: Instruction, codeName?: (code: string) => string): string | null {
  const verb = instruction as AttachmentVerb;
  switch (verb.verb) {
    case "AttachSourceTo":
      return "attach this card to that card";
    case "HealAmong":
      return `heal ${verb.exact ? "" : "up to "}${amountWords(verb.amount)} damage from among characters you control`;
    case "ChooseAttackers":
      return "declare an attack against the attached enemy";
    case "QuestProgressFirst":
      return verb.first ? "place progress from questing on the location before the quest" : "place progress from questing on the quest";
    case "PlaceBeforeActive":
      return "choose the location that takes progress first";
    case "GuardWith":
      return "reveal encounter cards until this card is guarded";
    // Overcome by Fear (145016): the copy goes onto, or comes off, the acting player's threat dial; no code names the card the record sits on.
    case "AttachToDial":
      return `attach ${verb.code && codeName ? codeName(verb.code) : "this card"} to ${verb.firstPlayer === true ? "the first player's" : "your"} threat dial`;
    case "DetachFromDial":
      return `detach ${verb.code && codeName ? codeName(verb.code) : "this card"} from your threat dial and set it aside`;
    case "PlayInto":
    case "Guarded":
      return null;
    default:
      return null;
  }
}

/** What one of the family's step-by-step choices asks for: the button and the prompt. Null for another verb. */
export function attachmentPickWords(asked: Instruction): { verb: string; prompt: string } | null {
  switch (asked.verb) {
    case "HealAmong":
      return { verb: "Heal", prompt: asked.exact ? "Choose a character to heal 1 damage from." : "Choose a character to heal 1 damage from, or Done to stop." };
    // Two locations would take the progress before the active location: the first player names the one that takes it first (08052:A:3, 310103:A:1).
    case "PlaceBeforeActive":
      return { verb: "Choose", prompt: "Choose the location that takes progress first." };
    case "ChooseAttackers":
      return { verb: "Attack", prompt: "Choose a character to attack the enemy, or Done once all attackers are declared." };
    default:
      return null;
  }
}

/** What a Reattach asks (the "attach ~ to another hero" Action, the Command that moves a picked attachment): the card that moves is named, and the new host is another one. */
export function reattachWords(instruction: InstructionOf<"Reattach">, moved: string | null): { verb: string; prompt: string } {
  // Command (11204) moves the attachment it picked to another eligible character; the Action moves the card itself to another hero.
  if (instruction.card === "picked") return { verb: "Attach", prompt: `Choose another eligible character to move ${moved ?? "it"} to.` };
  return { verb: "Attach", prompt: `Choose another hero to attach ${moved ?? "it"} to.` };
}
