// Rules: alep.vast (data/rules/entries.json). What the choices of the vast keyword ask (src/rules/families/eorl/vast.ts).
import type { Instruction } from "../../catalog/boundary.ts";

/** What an eorl instruction that asks for a card is asking, or null when it is not one of them. */
export function eorlPickWords(instruction: Instruction): { verb: string; prompt: string } | null {
  if (instruction.verb === "ExhaustMountOrHero") return { verb: "Exhaust", prompt: "Choose a Mount attachment or a hero you control to exhaust to travel here." };
  if (instruction.verb === "PlaceVastProgress") return { verb: "Place", prompt: `Choose a vast location to place ${instruction.amount} progress token${instruction.amount === 1 ? "" : "s"} on.` };
  return null;
}

/** The two options of the Vast Response (alep.vast, optional by rr.triggered-ability), or null when the choice is not that one. */
export function eorlBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string): string | null {
  const place = choose.options.find((option) => option.id === "place")?.instructions[0];
  if (place?.verb !== "PlaceVastProgress") return null;
  if (optionId === "decline") return "Place no progress";
  return optionId === "place" ? `Place ${place.amount} progress token${place.amount === 1 ? "" : "s"} on a vast location` : null;
}
