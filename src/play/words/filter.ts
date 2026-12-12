// The words of a pick filter's cards, shared by the pick and stat sentences (instruction.ts) and the deck family's (deck.ts): the Traits, "unique",
// "non-<Trait>" and the printed cost a filter names, so two branches that pick from different cards read apart (issue #554).
import type { PickSpec } from "../../catalog/boundary.ts";

/** A filter's card words without an article: "non-unique card with printed cost 2 or less", "questing Noldor character", "Spell card". `kind` is the noun. */
export function filterNoun(pick: PickSpec, kind: string): string {
  const traits = pick.traits ?? (pick.trait ? [pick.trait] : []);
  const words = [
    // "A questing character" (41025:A:2): the pick is of the characters committed to the quest.
    pick.committed === true ? "questing" : "",
    pick.unique === true ? "unique" : pick.nonUnique === true ? "non-unique" : "",
    ...(pick.notTraits ?? []).map((trait) => `non-${trait}`),
    traits.join(" or "),
    kind,
  ].filter((part) => part !== "");
  // "A card with printed cost 2 or less (3 or less if it is unique)" (300020:A:2): the cost a branch allows.
  const cost = typeof pick.maxCost === "number" ? ` with printed cost ${pick.maxCost} or less` : "";
  return `${words.join(" ")}${cost}`;
}

/** "a" or "an" before a filter's words: "unique" starts with a vowel letter but a consonant sound. */
export function filterArticle(noun: string): string {
  if (noun.startsWith("unique")) return `a ${noun}`;
  return /^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`;
}
