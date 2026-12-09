// Rules: rr.objective-cards, rr.replacement-effects, rr.cannot (data/rules/entries.json); ledger lines 306193:A:1, 306193:B:1, 306194:A:2, 306195:A:2, 306208:B:2, 306192:A:3, 306197:A:1, 306200:A:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Table).
// The log and last-move words of the tokens on the Fords objective: one sentence for each placement (with Grimrede's tax and the cap that cut it) and each removal (and the token that went to Ealdwulf). Pure.
import type { EngineStep } from "../../../../rules/core/intents.ts";

type Tokens = Extract<EngineStep, { kind: "fordsTokens" }>;

const tokens = (count: number): string => `${count} ${count === 1 ? "token" : "tokens"}`;

/** What cut a placement, as a clause: the tax of Grimrede, the cap of the side up, or both. Empty when nothing cut it. */
function cutWords(step: Tokens): string {
  const asked = step.asked ?? step.amount;
  const taxed = step.reduced === true ? `Grimrede's tax: ${asked - 1} instead of ${asked}` : "";
  const capped = step.cap != null ? `the cap of ${step.cap} stops the rest` : "";
  return [taxed, capped].filter((part) => part !== "").join("; ");
}

/** The sentence of one placement or removal, `card` the objective (or its name now) and `to` the card that took a removed token. */
export function fordsStepWords(step: Tokens, card: string, to: string | null): string {
  if (step.how === "removed") return `${tokens(step.amount)} removed from ${card}`;
  if (step.how === "moved") return `${tokens(step.amount)} ${step.amount === 1 ? "goes" : "go"} from ${card} to ${to ?? "Ealdwulf"}`;
  const cut = cutWords(step);
  if (step.amount === 0) return `No tokens placed on ${card}${cut ? ` (${cut})` : ""}`;
  return `${tokens(step.amount)} placed on ${card}${cut ? ` (${cut})` : ""}`;
}

/** The title of the banner group of the tokens: the card they lie on. */
export const fordsTitle = (card: string): string => card;

/** Grimrede moved to another player and back inside one move (306208:B:1 with a Rohan Renegade's shadow): his engagements in order. */
export function grimredeMovesWords(card: string, seats: readonly number[], seatCount: number): string {
  const names = seats.map((seat) => (seatCount > 1 ? `Player ${seat + 1}` : "you"));
  return `Moved and returned. ${card} engages ${names.join(", then ")}. The Battle is Joined returns him to the first player at once.`;
}

/** Grimrede destroyed (306208:B:3): the last quest point landed. `advances` is the stage that follows, when it advanced in the same move. */
export function grimredeDestroyedWords(card: string, advances: string | null): string {
  return `Destroyed. The last quest point is placed and ${card} is destroyed.${advances ? ` ${advances} advances.` : ""}`;
}

/** Chaos and Confusion (306206:A:1): the enemies, one of whose engagement Forced effects resolved a second time. */
export function chaosWords(enemies: readonly string[]): string {
  return `Resolves twice: a Forced effect of ${enemies.join(" and ")} resolves a second time.`;
}
