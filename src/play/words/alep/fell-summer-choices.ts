// Rules: alep.attribute-tokens (data/rules/entries.json); ledger lines 308005:A:2, 308007:A:2.
// The branches of the Choose records of Chariot Racer (a token on it) and Blue Staff (a search, a cut of the failed-quest threat, a resource), worded from what the branch does, and the gathering of the words of the shared sets and of each
// scenario (../fell-summer/).
import type { Instruction } from "../../../catalog/boundary.ts";
import { WORDS as brandywine } from "../fell-summer/brandywine.ts";
import { WORDS as bree } from "../fell-summer/bree.ts";
import { WORDS as fangs } from "../fell-summer/fangs.ts";
import { WORDS as oldforest } from "../fell-summer/oldforest.ts";
import { WORDS as pies } from "../fell-summer/pies.ts";
import { WORDS as shared } from "../fell-summer/shared.ts";
import { WORDS as sundown } from "../fell-summer/sundown.ts";
import type { ChooseInstruction, FellPlayerWords } from "../fell-summer/types.ts";

export { piesBranchCaution, piesBranchDetail } from "../../readouts/fell-summer/pies.ts";

const PARTS: readonly FellPlayerWords[] = [shared, pies, sundown, oldforest, bree, fangs, brandywine];

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "Place 1 Willpower token on this card", "Reduce each player's threat increase for questing unsuccessfully this round by 3", "Add 1 resource to the attached hero's pool", "Search your deck and add a card to your hand": null for any other branch. */
export function playerCardBranch(choose: ChooseInstruction, optionId: string, card: string | null): string | null {
  const option = choose.options.find((entry) => entry.id === optionId);
  const [first, second] = option?.instructions ?? [];
  // Blue Staff's three branches: no other card offers this set of options, so an official branch is never worded here.
  const staff = ["search", "threat", "resource"].every((id) => choose.options.some((entry) => entry.id === id));
  if (first?.verb === "PlaceAttributeToken" && second == null) return `Place 1 ${capital(first.stat)} token on ${card ?? "this card"}`;
  if (staff && first?.verb === "ReduceQuestThreat" && second == null && typeof first.amount === "number") return `Cut the threat from a failed quest by ${first.amount}`;
  if (staff && first?.verb === "AddResources" && first.to === "host" && second == null && typeof first.amount === "number") return `Add ${first.amount} resource${first.amount === 1 ? "" : "s"} to the attached hero's pool`;
  if (staff && first?.verb === "Choose" && second?.verb === "ShuffleDeck") return "Search the top 10 cards of your deck for a side quest or Spell card";
  return null;
}

/** The sentence under a Blue Staff row whose label is short: what the search does after it, and what the threat cut cuts. Null for any other branch. */
export function playerCardDetail(choose: ChooseInstruction, optionId: string): string | null {
  const staff = ["search", "threat", "resource"].every((id) => choose.options.some((entry) => entry.id === id));
  if (!staff) return null;
  if (optionId === "search") return "Add the card you choose to your hand, then shuffle your deck.";
  if (optionId === "threat") return "Each player's threat increase for questing unsuccessfully is smaller this round.";
  return null;
}

/** The label of a Choose branch of a Fell Summer card, or null. */
export function fellSummerBranchWords(choose: ChooseInstruction, optionId: string, card: string | null): string | null {
  return PARTS.reduce<string | null>((said, part) => said ?? part.branch?.(choose, optionId, card) ?? null, playerCardBranch(choose, optionId, card));
}

/** The sentence under a row of a Fell Summer card, or null. */
export function fellSummerBranchDetail(choose: ChooseInstruction, optionId: string): string | null {
  return PARTS.reduce<string | null>((said, part) => said ?? part.detail?.(choose, optionId) ?? null, playerCardDetail(choose, optionId));
}

/** A verb of the Fell Summer cycle inside a sentence, or null. */
export function fellSummerVerbWords(instruction: Instruction): string | null {
  return PARTS.reduce<string | null>((said, part) => said ?? part.verb?.(instruction) ?? null, null);
}

/** The sentence over a Pick of a Fell Summer card, or null. */
export function fellSummerPickWords(pick: Instruction, next: Instruction | undefined): { verb: string; prompt: string } | null {
  return PARTS.reduce<{ verb: string; prompt: string } | null>((said, part) => said ?? part.pick?.(pick, next) ?? null, null);
}
