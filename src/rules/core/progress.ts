// Rules: rr.effects (data/rules/entries.json).
//
// Progress taken off a card: up to `amount` comes off (never more than the card holds) and the step log records the loss as it records progress, with a negative amount.
import { currentCause, UNATTRIBUTED } from "./cause.ts";
import { breeShortfall } from "../families/fellsummer/bree/town.ts";
import type { EngineStep } from "./intents.ts";
import type { ScenarioState } from "./state.ts";
import { flagged, updateCard } from "./state.ts";

/** Takes up to `amount` progress off the card and logs it as a negative progress step. The state itself when the card is missing or holds none. */
export function takeProgressOff(state: ScenarioState, cardId: string | null | undefined, amount: number, steps: EngineStep[]): ScenarioState {
  const card = cardId ? state.cards[cardId] : undefined;
  if (!cardId || !card) return state;
  // Shared engine: asking for more progress than a card holds costs threat on Control the Town's Wolf-cult side (308023:B:2); nothing without its flag.
  const short = breeShortfall(state, cardId, amount, steps);
  const removed = Math.min(card.progress, Math.max(0, amount));
  // "Progress tokens cannot be added to, or removed from, this quest except by answering riddles" (131030:B:2): a card holding the flag keeps its progress against any card effect.
  if (removed <= 0 || flagged(state, cardId, "noProgressRemoved")) return short;
  steps.push({ kind: "progress", targetId: cardId, amount: -removed, cause: currentCause(steps, UNATTRIBUTED) });
  return updateCard(short, cardId, { progress: card.progress - removed });
}
