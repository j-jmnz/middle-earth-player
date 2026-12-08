// Rules: rr.explored, rr.destroy, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 301018:A:3, 301019:A:2, 301020:A:2, 301021:A:2, 301022:A:3, 301023:A:3, 301024:A:3, 301025:A:3.
// "Forced: When <this> is explored (defeated), flip this card over and reveal it": the card holds the flag `flipsClue` (the constant that implements the line). When the engine would explore the location or destroy the enemy it flips in place instead (docs/scenarios/oaths-of-the-rohirrim/
// the-aldburg-plot.md, Readings, the flips): it stays in play with its progress cleared (a Clue is no location) and its damage cleared (a Clue has no hit points, so the sweep of destroyOverwhelmed does not destroy it) and keeps its attachments, is no longer engaged or the active location, goes to no discard pile and no victory display, and the explored events are still heard. `clueRevealed` marks it until the settle sweep resolves the
// When Revealed of its side B (clue-sweep.ts).
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf, isLocationCard, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { addModifier } from "../../core/modified-stat.ts";
import { attachmentsOn, moveCard, unhost } from "../../core/zones.ts";
import { queueEvent } from "../../windows/queue.ts";
import { holdsClues } from "./clues.ts";

/**
 * The state after the card flipped in place, or null when it does not flip: it holds no `flipsClue`, shows side B already, or is a location that was not explored. Called where the engine destroys a card (core/destroy.ts, destroyCard).
 */
export function clueFlip(state: ScenarioState, id: string, explored: boolean, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): ScenarioState | null {
  const card = state.cards[id];
  if (!card || card.face === "B" || state.modifiers.length === 0 || !flagged(state, id, "flipsClue")) return null;
  const printed = printedOf(cards, card.code);
  const location = isLocationCard(printed);
  if (location ? !explored : printed.type !== "enemy") return null;
  // A guard that flips in place leaves its objective's side: the objective hears it, and the Clue keeps no guard link (the sweep attaches it to a hero).
  let next = explored ? announceGuardLeaving(state, id, true) : state;
  // The explored location is heard as any other: "After a location is explored" (301017:A:1) counts one that flips too.
  if (location && (state.activeLocation === id || state.secondActiveLocation === id)) next = queueEvent(next, { trigger: "activeExplored", seat: null, subject: id, amount: attachmentsOn(state, id).length });
  if (location && card.zone === "staging") next = queueEvent(next, { trigger: "locationExplored", seat: null, subject: id, amount: attachmentsOn(state, id).length });
  if (card.zone !== "staging") next = moveCard(next, id, { zone: "staging" });
  // A Clue objective is no location: the progress the explored location held goes with its side A (else the sweep that explores a full location would explore it again).
  if (card.progress > 0) steps.push({ kind: "progress", targetId: id, amount: -card.progress, cause: ruleCause(explored ? "rr.explored" : "rr.destroy") });
  if (card.guard) next = unhost(next, id);
  next = updateCard(next, id, { face: "B", controller: null, exhausted: false, progress: 0, damage: 0 });
  steps.push({ kind: "flipsOver", cardId: id, cause: ruleCause(explored ? "rr.explored" : "rr.destroy") });
  return addModifier(next, id, id, "clueRevealed", 1, "whileSourceInPlay");
}

/**
 * The objective a guard card guarded hears that the guard leaves play, as the guard's destruction or exploring begins, while the link still holds (the move that follows unhosts the guard): `guardLeftPlay` is about the objective (cardId), the guard is its subject and `explored` says whether the location was explored
 * ("When the attached location is explored, flip this card over", 301018:A:3). Only a game that deals Clues asks for it (the table flag `claimsClues`).
 */
export function announceGuardLeaving(state: ScenarioState, id: string, explored: boolean): ScenarioState {
  const guard = state.cards[id];
  if (!guard || guard.guard !== true || guard.host == null || state.modifiers.length === 0 || !holdsClues(state)) return state;
  return queueEvent(state, { trigger: "guardLeftPlay", seat: null, cardId: guard.host, subject: id, ...(explored ? { explored: true } : {}) });
}
