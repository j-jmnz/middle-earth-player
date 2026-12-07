// Rules: alep.vast (data/rules/entries.json). What the choices of the vast keyword ask (src/rules/families/eorl/vast.ts).
import type { Instruction } from "../../catalog/boundary.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { topFrame } from "../../rules/windows/windows.ts";

/** What an eorl instruction that asks for a card is asking, or null when it is not one of them. */
export function eorlPickWords(instruction: Instruction): { verb: string; prompt: string } | null {
  if (instruction.verb === "ExhaustMountOrHero") return { verb: "Exhaust", prompt: "Choose a Mount attachment or a hero you control to exhaust to travel here." };
  if (instruction.verb === "PlaceVastProgress") return { verb: "Place", prompt: `Choose a vast location to place ${instruction.amount} progress token${instruction.amount === 1 ? "" : "s"} on.` };
  return null;
}

/** The two options of a pile card its owner chooses for (alep.loot-piles, PlayFromLoot): "Leave <card> in your discard pile" and "Play <card> for no cost", the card being the one the running effect picked. */
function lootBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string): string | null {
  const play = choose.options.find((option) => option.id === "play")?.instructions[0];
  if (play?.verb !== "PlayFrom" || play.free !== true || !choose.options.some((option) => option.id === "discard")) return null;
  const data = topFrame(game)?.data;
  const id = data?.kind === "effect" ? data.picked?.at(-1) : undefined;
  const card = id ? name(id) : "the card";
  return optionId === "discard" ? `Leave ${card} in your discard pile` : optionId === "play" ? `Play ${card} for no cost` : null;
}

/** The two options of the Vast Response (alep.vast, optional by rr.triggered-ability) and of a pile card, or null when the choice is not one of them. */
export function eorlBranchWords(choose: Extract<Instruction, { verb: "Choose" }>, optionId: string, game: ScenarioState, name: (id: string) => string): string | null {
  const loot = lootBranchWords(choose, optionId, game, name);
  if (loot) return loot;
  const place = choose.options.find((option) => option.id === "place")?.instructions[0];
  if (place?.verb !== "PlaceVastProgress") return null;
  if (optionId === "decline") return "Place no progress";
  return optionId === "place" ? `Place ${place.amount} progress token${place.amount === 1 ? "" : "s"} on a vast location` : null;
}
