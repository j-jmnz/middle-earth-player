// The line under a revealed card while it is shown large (docs/design-system-table.md, Motion, Reveal): which card of the tap's
// reveals it is, and what its own steps did, in the words the last move's line and the log use (outcome.ts). Pure, so a test reads it.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

import { momentOf } from "./outcome.ts";
import type { RevealFacts } from "../words/reveal-effect.ts";

/** The line of a card whose When Revealed still waits for the player's answer after the intent: the dock or a sheet asks it. */
export const RESOLVING = "Resolving: answer the question shown";

/** The line of a card whose When Revealed ran and whose records change nothing a step does not tell (words/reveal-effect.ts, quiet). */
export const CHANGED_NOTHING = "Resolved, no change";

/** What the line reads of a reveal (motion/reveal.ts, Reveal): the card, the state before the intent that revealed it, the state that intent left and its own steps. */
export type Revealed = { cardId: string; before: ScenarioState; after: ScenarioState; steps: readonly EngineStep[] };

// Where the card is once the intent is resolved, for a reveal whose steps have no words of their own.
function placeWords(reveal: Revealed): string {
  const card = reveal.after.cards[reveal.cardId];
  switch (card?.zone) {
    case "staging":
      return "Added to the staging area";
    case "engaged":
      return reveal.after.seatCount > 1 && card.controller != null ? `Engages Player ${card.controller + 1}` : "Engages you";
    case "activeLocation":
    case "secondActiveLocation":
      return "Becomes the active location";
    case "encounterDiscard":
      return "Discarded";
    case "victory":
      return "Added to the victory display";
    default:
      return "Revealed";
  }
}

// The telling of the reveal's own steps. Both states are the one before the intent, so no fact the telling reads from the change of
// state (a skipped phase, a quest that went back: state-beats.ts) is told under each card; the log holds the whole intent's telling.
function tellOwn(reveal: Revealed, card: (cardId: string) => string): string[] {
  return (momentOf(reveal.before, reveal.before, reveal.steps, { card })?.lines ?? []).map((line) => line.text);
}

// Whether the card's When Revealed resolved in the intent (its frame was pushed), and whether it still waits on the stack after it.
function ran(reveal: Revealed): boolean {
  return reveal.steps.some((step) => step.kind === "push" && step.frame === "whenRevealed" && step.cardId === reveal.cardId);
}
function resolving(reveal: Revealed): boolean {
  return reveal.after.stack.some((frame) => frame.frame === "whenRevealed" && frame.cardId === reveal.cardId);
}

/**
 * What a revealed card did, one sentence a step: the telling of its own steps; "Resolving" while its When Revealed waits for an answer; or, when the
 * steps have no words, what its When Revealed records did (`facts`: a lasting effect it added, or that it changed nothing) and then where it went.
 * A lasting effect is said when it holds after the intent, or when the phase or round moved on and it may have ended with it.
 */
export function revealLines(reveal: Revealed, card: (cardId: string) => string, facts?: RevealFacts | null): string[] {
  const lines = tellOwn(reveal, card);
  if (resolving(reveal)) return [...lines, RESOLVING];
  if (lines.length > 0) return lines;
  const place = placeWords(reveal);
  if (!facts || !ran(reveal)) return [place];
  const holds = reveal.after.modifiers.some((modifier) => modifier.sourceId === reveal.cardId);
  const moved = reveal.after.phase !== reveal.before.phase || reveal.after.round !== reveal.before.round;
  if (facts.lasting.length > 0 && (holds || moved)) return [...facts.lasting, place];
  return facts.quiet ? [CHANGED_NOTHING, place] : [place];
}

/**
 * The line as drawn: "1 of 2 · " when the tap revealed more than one card, then as many of its sentences as `fits` allows (two at most),
 * and "+n more" for the rest. With no room for even the first sentence it is cut with an ellipsis, and "+n more" still follows it.
 */
export function revealCaption(index: number, count: number, lines: readonly string[], fits: (text: string) => boolean): string {
  const lead = count > 1 ? `${index + 1} of ${count} · ` : "";
  for (const take of [2, 1]) {
    const shown = lines.slice(0, take);
    if (shown.length < take && take > 1) continue;
    const rest = lines.length - shown.length;
    const text = `${lead}${shown.join(" · ")}${rest > 0 ? ` · +${rest} more` : ""}`;
    if (fits(text)) return text;
  }
  const more = lines.length > 1 ? ` · +${lines.length - 1} more` : "";
  let text = `${lead}${lines[0] ?? ""}`;
  while (text.length > lead.length + 1 && !fits(`${text}…${more}`)) text = text.slice(0, -1);
  return `${text.trimEnd()}…${more}`;
}
