// The words of brandywine's choice rows that the generic words do not say, and of its verbs inside a sentence. index.ts gathers them; the choice words of each record are in ../asks/<scenario id>.ts.
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  // The options whose id is "raft": tokens come off the player's Raft, or (310088:A:2) go on it.
  branch: (choose, optionId) => {
    if (optionId !== "raft") return null;
    const act = choose.options.find((option) => option.id === optionId)?.instructions;
    const removal = act?.find((instruction) => instruction.verb === "BrandywineRemoveRaftTokens");
    if (removal?.verb !== "BrandywineRemoveRaftTokens") return act?.some((instruction) => instruction.verb === "PlaceResourceTokens") ? "Place 2 tokens on your Raft" : null;
    return typeof removal.amount === "number" ? `Remove ${removal.amount} ${removal.amount === 1 ? "token" : "tokens"} from your Raft` : "Remove tokens from your Raft equal to the active location's Threat";
  },
  // Two Sandbanks would take the progress: the first player names the one that takes it first (310103:A:1).
  pick: (pick) => (pick.verb === "BrandywineSandbank" ? { verb: "Choose", prompt: "Choose the Sandbank that takes progress first." } : null),
  verb: (instruction) => {
    switch (instruction.verb) {
      case "BrandywineRemoveRaftTokens":
        return "remove tokens from a Raft";
      case "BrandywineRiverReturn":
        return "shuffle that location back into the River deck";
      case "BrandywineRiverSink":
        return "move the active location to the bottom of the River deck";
      case "BrandywineFlip":
        return instruction.to === "B" ? "flip Drogo Baggins and add him to the staging area" : "flip Drogo Baggins back";
      case "BrandywineNoteExplored":
        return "an active location was explored this round";
      case "BrandywineTakeRafts":
        return "each player takes a Makeshift Raft";
      case "BrandywineClearForSarnFord":
        return "discard the encounter cards in play";
      case "BrandywineEngageBrigands":
        return "each player engages Brigand enemies";
      case "BrandywineAdderDiscard":
        return "discard an Item attachment from the defender, or the defender";
      case "BrandywineChargeRaft":
        return "damage to the attacking enemy removes tokens from your Raft";
      case "BrandywineSandbank":
        return "choose the Sandbank that takes the progress";
      default:
        return null;
    }
  },
};
