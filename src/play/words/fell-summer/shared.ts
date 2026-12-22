// The words of the verbs the cycle's shared rules add (Last Gasp, the end of turncoat).
import type { FellPlayerWords } from "./types.ts";

export const WORDS: FellPlayerWords = {
  // The Distracting locations (pay a token or not) and We've Got Time!'s shadow.
  branch: (choose, optionId) => {
    const [first] = choose.options.find((entry) => entry.id === optionId)?.instructions ?? [];
    const pay = choose.options.some((entry) => entry.id === "pay" && entry.instructions[0]?.verb === "PlaceResourceTokens");
    if (pay) return optionId === "pay" ? "Place 1 resource token" : "Do nothing";
    if (!choose.options.some((entry) => entry.id === "tokens" && entry.instructions.some((one) => one.verb === "PlaceResourceTokens"))) return null;
    return first?.verb === "ModifyStat" ? "Attacking enemy gets +2 Attack" : "Place 2 resource tokens on a Distracting location";
  },
  pick: (pick, next) => {
    // The Wolf-cult (307040:A:2): the record discards, then asks which of the discarded Last Gasp effects resolves.
    if (pick.verb === "DiscardForLastGasp" || pick.verb === "TriggerLastGasp") return { verb: "Resolve", prompt: "Choose a discarded card. You resolve its Last Gasp effect." };
    // Attack on Bree's treachery (307026:A:1): one card at a time until the printed costs reach the amount; `paid` is what is left to reach.
    if (pick.verb === "DiscardCostAtLeast") return { verb: "Discard", prompt: pick.paid == null ? "Choose a card you control to discard. You discard until the total printed cost is high enough." : `Choose a card you control to discard. You still need a total printed cost of ${pick.paid}.` };
    if (pick.verb !== "Pick") return null;
    if (pick.pick.trait === "Distracting" && next?.verb === "PlaceResourceTokens") return { verb: "Choose", prompt: `Choose a Distracting location to place ${next.amount === 1 ? "1 resource token" : `${String(next.amount)} resource tokens`} on.` };
    const [later] = next?.verb === "Delay" && next.subject === "picked" ? next.instructions : [];
    if (pick.pick.attackingEnemy !== true) return null;
    if (later?.verb === "AttackActor") return { verb: "Choose", prompt: "Choose the attacking enemy. It attacks you again at the end of the combat phase if it is still in play." };
    if (later?.verb === "DiscardRandomFromHand") return { verb: "Choose", prompt: "Choose the attacking enemy. You discard a random card at the end of the combat phase if it is still in play." };
    return null;
  },
  verb: (instruction) => {
    switch (instruction.verb) {
      case "TriggerLastGasp":
        return instruction.each ? "trigger the Last Gasp effects" : "trigger the Last Gasp effect";
      case "DiscardForLastGasp":
        return "discard cards from the encounter deck and resolve a Last Gasp effect among them";
      case "LoseTurncoat":
        return "it loses turncoat";
      default:
        return null;
    }
  },
};
