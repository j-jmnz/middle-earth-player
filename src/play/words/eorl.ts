// Rules: alep.vast (data/rules/entries.json). What the two choices of the vast keyword ask (src/rules/families/eorl/vast.ts).
import type { Instruction } from "../../catalog/boundary.ts";

/** What an eorl instruction that asks for a card is asking, or null when it is not one of them. */
export function eorlPickWords(instruction: Instruction): { verb: string; prompt: string } | null {
  if (instruction.verb === "ExhaustMountOrHero") return { verb: "Exhaust", prompt: "Choose a Mount attachment or a hero you control to exhaust to travel here." };
  if (instruction.verb === "PlaceVastProgress") return { verb: "Place", prompt: `Choose a vast location to place ${instruction.amount} progress token${instruction.amount === 1 ? "" : "s"} on.` };
  return null;
}
