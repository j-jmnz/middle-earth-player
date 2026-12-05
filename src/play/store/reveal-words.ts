// The line under a revealed card while it is shown large (docs/design-system-table.md, Motion, Reveal; issue #448): which card of the tap's
// reveals it is, and what its own steps did, in the words the last move's line and the log use (outcome.ts). Pure, so a test reads it.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

import { momentOf } from "./outcome.ts";

/** What the line reads of a reveal (motion/reveal.ts, Reveal): the card, the state it was revealed in, the state the intent left and its own steps. */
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

// The telling of the reveal's own steps. Both states are the one the card was revealed in, so no fact the telling reads from the
// change of state (a skipped phase, a quest that went back: state-beats.ts) is told under each card.
function tellOwn(reveal: Revealed, card: (cardId: string) => string): string[] {
  try {
    return (momentOf(reveal.before, reveal.before, reveal.steps, { card })?.lines ?? []).map((line) => line.text);
  } catch {
    // The telling met steps it reads only with the whole intent: the card keeps the words of its place.
    return [];
  }
}

/** What a revealed card did, one sentence a step: the telling of its own steps, or where it went when they have none. */
export function revealLines(reveal: Revealed, card: (cardId: string) => string): string[] {
  const lines = tellOwn(reveal, card);
  return lines.length > 0 ? lines : [placeWords(reveal)];
}

/**
 * The line as drawn: "1 of 2 · " when the tap revealed more than one card, then as many of its sentences as `fits` allows (two at most),
 * and "+n more" for the rest. With no room for even the first sentence it is cut with an ellipsis.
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
  let text = `${lead}${lines[0] ?? ""}`;
  while (text.length > lead.length + 1 && !fits(`${text}…`)) text = text.slice(0, -1);
  return `${text.trimEnd()}…`;
}
