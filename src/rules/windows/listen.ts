// Rules: rr.triggered-ability, rr.in-play-and-out-of-play, rr.triggering-condition (data/rules/entries.json).
import type { Effect, PickSpec } from "../../catalog/boundary.ts";
import { effectWithId, recordsOf } from "../../catalog/effect-index.ts";

import { effectCause, type Cause } from "../core/cause.ts";
import { LEAVING_EVENTS, textBlank } from "../families/attachments/hold.ts";
import { triggerHears } from "../families/play/hooks.ts";
import type { ReduceContext } from "../interpret/interpret.ts";
import { matchesPick } from "../interpret/pick.ts";
import type { CardInstance, Frame, GameEvent, ScenarioState } from "../core/state.ts";
import { flagged, inPlay } from "../core/state.ts";
import { engagedAs } from "../core/engaged.ts";
import { isPlayerType, printedOf } from "../core/printed.ts";
import { areaHeadOf, firstOfArea, isolatedAreas } from "../families/breaking/areas.ts";

// Effect records by card code and by id, built once per effect list (src/catalog/effect-index.ts): the triggers, constants and Actions look a card's
// records up many times a step, and the list holds every card's.
export function effectsOf(ctx: { effects: readonly Effect[] }, code: string): readonly Effect[] {
  return recordsOf(ctx.effects, code);
}

/** The cause a printed line gives its effects: the first record of the card `code` that owns `line`, or null when the game holds none. A verb that runs for a card's line outside its own record names it. */
export function lineCause(ctx: { effects: readonly Effect[] }, code: string, line: string): Cause | null {
  const record = recordsOf(ctx.effects, code).find((effect) => effect.lines.includes(line));
  return record ? effectCause(record) : null;
}

// A Response offer, a sheet or a log line names its record by id.
export function effectById(ctx: { effects: readonly Effect[] }, id: string): Effect | undefined {
  return effectWithId(ctx.effects, id);
}

// Whether a Forced or Triggered effect of the end of a phase or round lost its card to a delayed effect of the same moment, which resolves first (triggers.ts, crossBoundary): the card is back in a hand or a deck,
// out of play, and its effect does nothing (Gwaihir 08059:A:2 returns Wilyador, who is then not discarded by 22117:A:3).
export function bearerReturned(state: ScenarioState, frame: Frame, effectId: string, ctx: { effects: readonly Effect[] }): boolean {
  if (frame.frame !== "forced" || !frame.cardId) return false;
  const zone = state.cards[frame.cardId]?.zone;
  if (zone !== "hand" && zone !== "deck") return false;
  const effect = effectById(ctx, effectId);
  return (effect?.trigger === "endOfPhase" || effect?.trigger === "endOfRound") && effect.fromHand !== true;
}

// The card an event is about: the one it is limited to, or the one it names.
export function aboutCard(event: GameEvent): string | undefined {
  return event.cardId ?? event.subject;
}

// The player who controls a card's abilities, or null for a card nobody controls. An encounter card in the staging area is the scenario's
// (rr.ownership-and-control), whoever revealed it: the revealing seat it notes there (windows/frames.ts) is read only for its staging area.
export function answeringController(listener: CardInstance, ctx: ReduceContext): number | null {
  if (listener.controller == null) return null;
  return listener.zone === "staging" && !isPlayerType(printedOf(ctx.cards, listener.code)) ? null : listener.controller;
}

// The seat a card's abilities answer for: its controller, else the first player (rr.first-player; Signs of Gollum, 02014:A:1), or, while the staging
// areas are isolated, the first player of the card's own area (mec108.create-staging-area).
export function answeringSeat(state: ScenarioState, listener: CardInstance, ctx: ReduceContext): number {
  const controller = answeringController(listener, ctx);
  if (controller != null) return controller;
  const head = isolatedAreas(state) ? areaHeadOf(state, listener.id) : null;
  return head == null ? state.firstPlayer : firstOfArea(state, head);
}

// Whether a card matches an effect's subject filter, from the listener's side: the filter's predicates, and whose card it
// is (`control`, an enemy's `engaged`). Its zone is not read, so a card that just left play still matches. `left` is set when the card left play
// as a character with the answered event (leftAsCharacter): it is read as it was in play, under the control of the seat it left (`left.seat`), though a card removed from the game has no controller.
export function subjectMatches(state: ScenarioState, id: string, spec: PickSpec, listener: CardInstance, ctx: ReduceContext, left?: { seat: number | null }): boolean {
  const card = state.cards[id];
  if (!card) return false;
  const seat = answeringSeat(state, listener, ctx);
  const controller = left ? left.seat : card.controller;
  if (spec.type === "enemy") {
    // An enemy in the staging area that is considered engaged with the player is engaged with him (rr.engaged).
    if (spec.engaged != null && !engagedAs(state, id, spec.engaged, seat)) return false;
    if (spec.stagingOnly && card.zone !== "staging") return false;
  } else if (spec.control === "you" && controller !== seat) return false;
  else if (spec.control === "other" && (controller == null || controller === seat)) return false;
  return matchesPick(state, id, spec, { seat, sourceId: listener.id, counting: true, ...(left ? { leftPlay: true } : {}) }, ctx);
}

/** Whether the event announces that a character left play (its destruction, or its leaving from a player's control or as a character nobody controls, `asCharacter`): the card is read as it was in play, so an objective ally is still an ally (PickContext.leftPlay; rm.grima-objective-ally). */
// A player's attachment that leaves play has a seat too: the mark reads only the objective-ally type (pick-type.ts), and no objective ally attaches to a card a player controls.
export function leftAsCharacter(event: GameEvent): boolean {
  return event.trigger === "characterDestroyed" || (event.trigger === "leftPlay" && (event.seat != null || event.asCharacter === true));
}

// The effects whose conditions read the answered event's card (`matches` on `card: "subject"`), by record.
const READS_SUBJECT = new WeakMap<Effect, boolean>();
function readsSubject(effect: Effect): boolean {
  let reads = READS_SUBJECT.get(effect);
  if (reads == null) {
    reads = JSON.stringify(effect).includes('"card":"subject"');
    READS_SUBJECT.set(effect, reads);
  }
  return reads;
}

/** The scope and frame mark of an event about an objective that left play as a character (`subjectLeftPlay`), for an effect that reads its subject: a `matches` condition on it reads it as the ally it was.
 * A hero or an ally reads its printed type anyway, and an effect that does not read the subject has no use for it, so their frames carry no mark. */
export function subjectLeftPlayOf(state: ScenarioState, event: GameEvent, effect: Effect, ctx: ReduceContext): { subjectLeftPlay?: true } {
  const about = aboutCard(event);
  const card = about == null ? undefined : state.cards[about];
  return card != null && leftAsCharacter(event) && readsSubject(effect) && printedOf(ctx.cards, card.code).type === "objective" ? { subjectLeftPlay: true } : {};
}

// Whether the listener's text box is blank for this event. A card's own ability that hears it leave play reads the text box as it left, though what blanked it left with it (`leftBlank`, noted by
// noteLeavingBlank): Thrór's Key's blank "doesn't end until after the attached location is discarded" (ruling 3.060), however long the explored location's Forced effects wait (a stage that completes in the same resolution).
// Only the events of its leaving read the note (LEAVING_EVENTS): a later event about the card out of play reads it as it is then.
function blankAsHeard(state: ScenarioState, effect: Effect, listener: CardInstance, event: GameEvent, ctx: ReduceContext): boolean {
  if (listener.leftBlank === true && !inPlay(listener.zone) && LEAVING_EVENTS.has(event.trigger) && hearsFromAnywhere(effect, listener, event)) return true;
  return textBlank(state, listener.id, ctx.cards);
}

// Whether an effect on this card hears the event. Without a subject an event about one card is heard by that card only
// (an event about no card, by every card). `eventSeat` asks that it happened to the card's controller, or to another player.
export function hears(state: ScenarioState, effect: Effect, listener: CardInstance, event: GameEvent, ctx: ReduceContext): boolean {
  if (!triggerHears(effect.trigger, event.trigger)) return false;
  // A card whose printed text box is blank has none of its abilities (rr.blank).
  if (!effect.unblankable && blankAsHeard(state, effect, listener, event, ctx)) return false;
  // A character that cannot trigger its effect cannot use its own Responses (Sacked!, 02048:A:1).
  if (effect.timing === "response" && (flagged(state, listener.id, "cannotTriggerEffects") || (listener.controller != null && flagged(state, `seat:${listener.controller}`, "cannotTriggerEffects")))) return false;
  // Unconscious characters cannot trigger abilities, Forced ones included (hob.unconscious-characters).
  if (effect.timing === "forced" && state.modifiers.length > 0 && flagged(state, listener.id, "cannotTriggerForced")) return false;
  if (effect.byEncounterDeck && !event.fromDeck) return false;
  // Damage that cannot be canceled (DamageCard `uncancelable`) is not offered to an ability that cancels it.
  if (event.uncancelable && effect.instructions.some((instruction) => instruction.verb === "CancelDamage")) return false;
  if (effect.notFromDiscard && event.fromDiscard) return false;
  if (effect.notCanceled && event.revealCanceled) return false;
  if (effect.onlyCanceled && !event.revealCanceled) return false;
  if (effect.byPlay && !event.byPlay) return false;
  // An event stamped with the clock is heard only by cards that were in play when it occurred (rr.forced: a Forced effect must be in play and active at the time its trigger occurs).
  if (event.at != null && listener.enteredPlay > event.at) return false;
  if (effect.eventSeat) {
    const mine = answeringSeat(state, listener, ctx);
    if (event.seat == null || (effect.eventSeat === "you") !== (event.seat === mine)) return false;
  }
  const about = aboutCard(event);
  if (effect.subject == null) return event.cardId == null || event.cardId === listener.id;
  if (effect.subject === "self") return about === listener.id;
  if (effect.subject === "host") return about != null && about === listener.host;
  return about != null && subjectMatches(state, about, effect.subject, listener, ctx, leftAsCharacter(event) ? { seat: event.seat } : undefined);
}

// An ability that hears an event about its own card resolves from wherever the card went (rr.in-play-and-out-of-play: "after
// ~ leaves play"); any other listens only while its card is in play.
export function hearsFromAnywhere(effect: Effect, listener: CardInstance, event: GameEvent): boolean {
  const about = aboutCard(event);
  return about === listener.id && (effect.subject === "self" || (effect.subject == null && event.cardId === listener.id));
}
