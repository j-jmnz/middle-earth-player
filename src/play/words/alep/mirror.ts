// Rules: alep.the-mirror-of-galadriel-earning-a-boon (data/rules/entries.json). What a branch of a Choose does in The Mirror of Galadriel's records (src/catalog/families/alep-standalone/mirror.ts): the earn and search branches.
import type { Instruction } from "../../../catalog/boundary.ts";

/** A search of the Mirror's travel locations, "your deck", "your deck or collection": where it looks. */
const sources = (instruction: Extract<Instruction, { verb: "SearchForAlly" }>): string => [instruction.deck ? "your deck" : null, instruction.collection ? "your collection" : null, instruction.boons ? "unearned boons" : null].filter((one) => one != null).join(" or ");

/** The words of the Mirror's verbs inside a choice ("Earn 1 random Tier 1 boon"), or null for any other verb. */
export function mirrorWords(instruction: Instruction): string | null {
  switch (instruction.verb) {
    case "EarnMirrorBoon":
      return instruction.random === true ? `earn 1 random ${instruction.tiers.join(" or ")} boon` : `choose and earn 1 ${instruction.tiers.join(" or ")} boon`;
    case "SearchForAlly": {
      const kinds = instruction.matches.map((match) => (match.name ? `an ally named ${match.name}` : `${match.unique ? "a unique " : "a "}${match.trait ?? ""} ally${match.maxCost != null ? ` with a printed cost of ${match.maxCost} or less` : ""}`.replace("  ", " ")));
      return `search ${sources(instruction)} for ${kinds.join(" or ")} and put it into play`;
    }
    default:
      return null;
  }
}
