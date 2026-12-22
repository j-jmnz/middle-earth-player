// Rules: rr.damage, rr.explored, rr.destroy (data/rules/entries.json). "Any damage dealt to locations is instead placed as progress" (307081:A:1): the damage a location with the enemy type would take, after its cancels and caps, is progress. No damage is taken, so nothing hears damage.
// A location explored this way is also a destroyed enemy (docs/scenarios/fell-summer/secrets-of-the-old-forest.md); explored by progress it is not.
import type { Cause } from "../../../core/cause.ts";
import { destroyCard } from "../../../core/destroy.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { questPointsOf } from "../../../quest/quest.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { noteHostDefeated } from "../../attachments/hold.ts";
import { notePlaced, progressRoom } from "../../south/locations.ts";

export function damageAsProgress(state: ScenarioState, id: string, amount: number, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], cause: Cause): ScenarioState {
  const card = state.cards[id];
  if (!card) return state;
  const placed = Math.min(amount, progressRoom(state, id, cards));
  if (placed <= 0) return state;
  let next = notePlaced(updateCard(state, id, { progress: card.progress + placed }), id, placed, cards);
  steps.push({ kind: "progress", targetId: id, amount: placed, cause });
  const points = questPointsOf(next, next.cards[id] ?? card, cards);
  if (points == null || card.progress + placed < points) return next;
  next = destroyCard(noteHostDefeated(next, id), id, cards, steps, true, true);
  if (inPlay(next.cards[id]?.zone ?? "removed")) return next;
  next = queueEvent(next, { trigger: "enemyDestroyed", seat: card.controller, subject: id, ...(card.zone === "staging" ? { fromStaging: true } : {}) });
  // The cards that answer an explored location's leaving play (Old Man Willow's Forced effect, 307083:A:2).
  return queueEvent(next, { trigger: "leftPlay", seat: null, cardId: id, explored: true });
}
