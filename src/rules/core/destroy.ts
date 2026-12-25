// Rules: rr.destroy, rr.hit-points, rr.attachment-cards, rr.discard-pile-and-victory-display, rr.victory, ltp.victory-x (data/rules/entries.json). A card leaving play: its destruction by damage, the attachments it releases and the zone it goes to.
import { announceHostLeaving, isGuarded, noteHostDefeated, noteLeavingBlank, releaseGuarded } from "../families/attachments/hold.ts";
import type { EngineStep } from "./intents.ts";
import { cardTypeOf, fromEncounterDeck, isCharacterType, isLocationCard, printedOf, type PrintedCard } from "./printed.ts";
import { queueEvent } from "../windows/queue.ts";
import type { CardInstance, ScenarioState } from "./state.ts";
import { flagged, heldAmount, updateCard } from "./state.ts";
import { claimedDestination, discardedDetached, returnedToDeck } from "../families/objectives/claimed.ts";
import { returnAttachedEnemy } from "../families/angmar/reanimate/attached.ts";
import { attachmentsOn, inPlay, moveCard, releaseGrappled, type Destination } from "./zones.ts";
import { noteExplored } from "../families/haradrim/explored.ts";
import { discardedFromPlay } from "../families/play/hooks.ts";
import { alliesToHandDestination } from "../families/deck/rules.ts";
import { victoryOf } from "./printed-stat.ts";
import { eliminateEmpties, markLoss } from "./eliminate.ts";
import { announceAllyLeft } from "./ally-left.ts";
import { indestructible } from "./keyword-flags.ts";
import { addModifier, modifiedStat } from "./modified-stat.ts";
import { healingSource } from "../families/mordor/fury.ts";
import { resourcesRead } from "../families/grapple/values.ts";
import { shuffleBackInstead, shufflesInsteadOfDestroyed } from "../families/nightmare/shuffle-back.ts";
import { noteDefeatedReveal } from "../families/encounter/defeated-reveal.ts";
import { clueFlip } from "../families/eorl/clue-flip.ts";
import { steedsToWild } from "../families/eorl/steeds.ts";
import { turnInsteadOfDestroyed } from "../families/fellsummer/bree/orc-eyes.ts";

// A hero, ally or enemy whose damage reached its hit points: the cards attached to it hear it ("When attached enemy is destroyed", families/attachments/hold.ts), it is
// destroyed, and Responses and Forced effects hear that a hero or ally (rr.destroy) or an enemy was destroyed. Damage and the sweep below both end this way.
export function destroyAndAnnounce(state: ScenarioState, instance: CardInstance, printed: PrintedCard, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[]): ScenarioState {
  // Fury (22019:A:2): the enemy heals and keeps playing, and Fury is discarded, instead (inert unless it holds the flag).
  const fury = printed.type === "enemy" ? healingSource(state, instance) : null;
  if (fury) return destroyCard(updateCard(state, instance.id, { damage: 0 }), fury, cards, steps);
  // "When Corsair Duelist would be defeated, remove 1 resource and all damage from it instead" (905005:A:2): while it counts a resource it loses one and its damage, and is not defeated (inert unless it holds the flag).
  if (printed.type === "enemy" && flagged(state, instance.id, "resourceInsteadOfDestroyed") && resourcesRead(state, instance.id) > 0) return updateCard(state, instance.id, { damage: 0, resources: instance.resources - 1 });
  // A Murder of Crows (905502:A:2) shuffles back into the encounter deck instead: it is never destroyed (inert unless it holds the flag).
  if (printed.type === "enemy" && shufflesInsteadOfDestroyed(state, instance)) return noteDefeatedReveal(shuffleBackInstead(state, instance.id), instance.id);
  // "If an attack by Orc-eyes would destroy a printed ally, that character gains turncoat instead" (308019:A:2): inert unless its attack marked the ally.
  const turned = state.modifiers.length > 0 && isCharacterType(printed) ? turnInsteadOfDestroyed(state, instance, cards, steps) : null;
  if (turned) return turned;
  let next = state;
  if (printed.type === "enemy" || printed.type === "hero") next = noteHostDefeated(next, instance.id, printed.type === "hero" ? cards : undefined);
  next = destroyCard(next, instance.id, cards, steps, false, true);
  if (isCharacterType(printed)) next = queueEvent(next, { trigger: "characterDestroyed", seat: instance.controller, subject: instance.id });
  // Under Assault (145075:B:4) the event carries the enemy's total Threat as it stood in play, for the progress its destruction places (a Wraith on Wings' resources count; they stop counting once it has left play).
  const threat = printed.type === "enemy" && state.questStage != null && flagged(state, state.questStage, "assault") ? { amount: modifiedStat(state, instance, "threat", cards) } : {};
  // An enemy destroyed in the staging area says so ("After an enemy in the staging area is destroyed", 300004:A:2: the `fromStaging` condition), as it no longer lies there.
  const staged = printed.type === "enemy" && instance.zone === "staging" ? { fromStaging: true } : {};
  if (printed.type === "enemy") next = queueEvent(next, { trigger: "enemyDestroyed", seat: instance.controller, subject: instance.id, ...threat, ...staged });
  return next;
}

// A character or enemy whose damage is at or above its hit points is destroyed however the hit points came down
// (rr.hit-points): a hit point bonus that ends, or leaves with its source, puts the card it held up in the discard pile.
// `held` keeps a card whose damage is still being answered (damageHeld, when some card could cancel it).
export function destroyOverwhelmed(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>, steps: EngineStep[], held: (state: ScenarioState, id: string) => boolean = () => false): ScenarioState {
  let next = state;
  for (const instance of Object.values(state.cards)) {
    if (instance.damage <= 0 || !inPlay(instance.zone)) continue;
    const printed = printedOf(cards, instance.code);
    // A card turned to a side that prints hit points of its own (Host of Rohan, the flipped Assassin at Edoras) has them too (printedStat reads the side).
    if ((printed.health == null && !(instance.face === "B" && (printed.upgraded?.health ?? 0) > 0)) || indestructible(state, instance.id, printed)) continue;
    const current = next.cards[instance.id];
    if (!current || !inPlay(current.zone) || current.damage < modifiedStat(next, current, "hitPoints", cards)) continue;
    if (held(next, instance.id)) continue;
    // An enemy whose indestructible lapsed with its lethal damage still on it (Captain Sahír once no enemy has a resource, 12150:B:1), or whose hit points fell under its damage
    // (The Thing in the Depths with a seat eliminated, 12049), is destroyed all the same and announces it: Sahír's win (12150:B:3) and the Thing's (12041:B:3) hear it.
    next = destroyAndAnnounce(next, instance, printed, cards, steps);
  }
  return next;
}

function heroHostInPlay(state: ScenarioState, instance: CardInstance): boolean {
  if (!instance.host) return false;
  return state.cards[instance.host]?.zone === "heroes";
}

/** The seat whose discard pile a discarded player card goes to, or null for a card that goes to the encounter discard pile: a card goes to the discard pile of its originating deck (rr.discard-pile-and-victory-display).
 * A player card under nobody's control is still its owner's and goes to that discard pile when it is a captive, an ally in the staging area (Retreat from Osgiliath, 145074:B:2) or lies on a host: on a Nameless enemy (families/nameless), on an enemy that lost turncoat or
 * on a character that turned coat (alep.turncoat-enemies, alep.turncoat-characters). A card held for its owner (`held`, Guarded) is not discarded to a player's pile here. */
export function playerDiscardSeat(instance: CardInstance, printed: PrintedCard): number | null {
  if (fromEncounterDeck(printed)) return null;
  if (instance.controller != null || ((instance.captive === true || instance.zone === "staging" || (instance.host != null && !instance.held)) && instance.owner != null)) return instance.owner ?? instance.controller ?? 0;
  return null;
}

/** The pile an effect that discards a card puts it in, by the card's originating deck (rr.discard-pile-and-victory-display): the encounter discard pile for a card in play that no player owns or controls (an encounter attachment: Caught in a Web, 01080)
 * and for an encounter card though a player controls it (Iârion, 09016; Gwaihir, 146041, who has no encounter set). A player objective is no encounter card. Else its owner's discard pile. Null for a card out of play that belongs to no seat: there is nothing to discard. */
export function discardDestination(instance: CardInstance, printed: PrintedCard): Destination | null {
  const seat = instance.owner ?? instance.controller;
  if (inPlay(instance.zone) && (seat == null || (fromEncounterDeck(printed) && printed.type !== "player-objective"))) return { zone: "encounterDiscard" };
  return seat == null ? null : { zone: "discard", seat };
}

export function defeatedDestination(
  instance: CardInstance,
  printed: PrintedCard,
  state: ScenarioState,
  // The card is an attachment released because its host left play (a Clue goes back to the staging area then and to the encounter discard pile otherwise, families/objectives/claimed.ts).
  hostGone = false,
): Destination {
  if ((printed.type === "enemy" || isLocationCard(printed)) && victoryOf(instance, printed) != null) {
    return { zone: "victory" };
  }
  // A card put into play for a time leaves the game when it leaves play (PutIntoPlay `then: removeFromGame`, 11212:A:2).
  if (instance.temporary || (state.modifiers.length > 0 && flagged(state, instance.id, "removedWhenLeavesPlay"))) return { zone: "removed" };
  // A claimed objective whose text returns it (01108:A:2, 12071:A:1) goes back to the staging area when discarded or detached (families/objectives/claimed.ts).
  // A Captive destroyed under To Isengard! or an enemy goes to its owner's discard pile (families/captives).
  const ownerSeat = playerDiscardSeat(instance, printed);
  const usual: Destination =
    ownerSeat != null
      ? { zone: "discard", seat: ownerSeat }
      : printed.type === "quest"
        ? { zone: "setAside" }
        : { zone: "encounterDiscard" };
  return claimedDestination(state, instance, usual, hostGone);
}

// Each card attached to a card that leaves play is discarded at the same time (rr.attachment-cards), to the discard pile of
// its own deck (rr.discard-pile-and-victory-display). A Permanent boon or burden on a hero is removed from the game instead.
export function releaseAttachments(
  state: ScenarioState,
  id: string,
  cards: ReadonlyMap<string, PrintedCard>,
  steps: EngineStep[],
): ScenarioState {
  const host = state.cards[id];
  if (!host || host.attachments.length === 0) return state;
  const hostPrinted = printedOf(cards, host.code);
  const attachmentIds = host.attachments;
  let next = state;
  for (const attachmentId of attachmentIds) {
    const attachment = next.cards[attachmentId];
    if (!attachment) continue;
    // A Guarded attachment the card guarded goes to its player instead (families/attachments/hold.ts).
    if (isGuarded(next, attachmentId)) {
      next = releaseGuarded(next, attachmentId);
      continue;
    }
    // An enemy that was lying on the host as an attachment returns to the staging area as an enemy (families/angmar/reanimate/attached.ts).
    const returned = returnAttachedEnemy(next, attachmentId);
    if (returned) {
      next = returned;
      continue;
    }
    // A claimed objective that returns to the top of the encounter deck when its hero leaves play (Signs of Gollum, families/objectives/claimed.ts).
    const toDeck = returnedToDeck(next, attachmentId);
    if (toDeck) {
      next = toDeck;
      steps.push({ kind: "destroy", targetId: attachmentId });
      continue;
    }
    // A claimed objective that is discarded when it is detached (The Old Thrush, 50208:A:2).
    const detached = discardedDetached(next, attachmentId);
    if (detached) {
      next = detached;
      steps.push({ kind: "destroy", targetId: attachmentId });
      continue;
    }
    const printed = printedOf(cards, attachment.code);
    const dest: Destination =
      (cardTypeOf(host, hostPrinted) === "hero" && printed.keywords.permanent) || flagged(next, attachmentId, "removedWithHost")
        ? { zone: "removed" }
        : defeatedDestination(attachment, printed, next, true);
    next = moveCard(next, attachmentId, dest);
    steps.push({ kind: "destroy", targetId: attachmentId });
    if (printed.leavesPlayLoses) next = markLoss(next, `${printed.name} left play`);
  }
  return next;
}

export function destroyCard(
  state: ScenarioState,
  id: string,
  cards: ReadonlyMap<string, PrintedCard>,
  steps: EngineStep[],
  explored = false,
  // Damage destroyed it: it was not discarded (rr.destroy, families/play/hooks.ts).
  byDamage = false,
): ScenarioState {
  const instance = state.cards[id];
  if (!instance) return state;
  const printed = printedOf(cards, instance.code);
  if (printed.keywords.permanent && heroHostInPlay(state, instance)) return state;
  // The cards attached to a leaving location or destroyed enemy hear about it, with whether the location was explored decided here (announceHostLeaving).
  // A location that cannot leave the staging area cannot be explored while it cannot (rr.cannot is absolute, rr.explored places it in the discard pile; FFG's answer: docs/brief.md, Core round): nothing happens, and the sweep that finds its progress at its quest points
  // explores it the ordinary way, once, when the effect that holds it has ended. A card whose own text answers its exploring (`exploresWhileHeld`, The Crossing at Tharbad 08071:A:3) is explored in place, once: `exploredHeld` stops a second exploring.
  const held = explored && isLocationCard(printed) && instance.zone === "staging" && flagged(state, id, "cannotLeaveStaging");
  if (held && (!flagged(state, id, "exploresWhileHeld") || flagged(state, id, "exploredHeld"))) return state;
  const stays = held;
  // "X is its Threat" of a Forced effect that hears the exploring reads the Threat as it stood in play (City Forum: +1 for each resource), gone once the card left play; noted only in a game with a card that reads it (`notesExploredThreat`, Bribes 21033:A:2).
  const threatInPlay = explored && isLocationCard(printed) && flagged(state, "table", "notesExploredThreat") ? { subjectThreat: modifiedStat(state, instance, "threat", cards) } : {};
  const flipped = clueFlip(state, id, explored, cards, steps);
  if (flipped) return flipped;
  let next = announceHostLeaving(state, id, cards, explored);
  // The active location explored: every card hears it (in The Mirror of Galadriel with the seat whose active location it was, 505052:A:1), with the number of attachments it had (10006:A:1, 19026:A:2).
  if (explored && isLocationCard(printed) && (state.activeLocation === id || state.secondActiveLocation === id)) next = queueEvent(next, { trigger: "activeExplored", seat: state.mirror ? (state.secondActiveLocation === id ? 1 : 0) : null, subject: id, amount: attachmentsOn(state, id).length, ...threatInPlay });
  // A location explored in the staging area (not the active location, which announced itself above) is heard by "after a location is explored" (Northern Tracker, The Evening Star).
  // One that is also an enemy is explored while engaged too (307081:A:1).
  if (explored && isLocationCard(printed) && (instance.zone === "staging" || (printed.alsoLocation === true && instance.zone === "engaged"))) next = queueEvent(next, { trigger: "locationExplored", seat: null, subject: id, amount: attachmentsOn(state, id).length, ...threatInPlay });
  // A location in the staging area that is explored detaches the enemies grappled with it (dcce.grapple).
  if (explored && isLocationCard(printed) && instance.zone === "staging") next = releaseGrappled(next, id);
  next = noteExplored(next, id, explored, cards);
  if (stays) return addModifier(next, id, id, "exploredHeld", 1, "whileSourceInPlay");
  next = steedsToWild(next, id, explored, byDamage);
  // Its own abilities that hear it leave play read its text box as it is now, before an attachment that blanks it is released (ruling 3.060).
  next = noteLeavingBlank(next, id, cards);
  next = releaseAttachments(next, id, cards, steps);
  const latest = next.cards[id] ?? instance;
  // "Add each ally that leaves play to its owner's hand instead of placing it in the discard pile" (families/deck/rules.ts).
  // An enemy that "gains victory" (the flag gainsVictory, 11178:A:1) goes to the victory display as one that prints it does.
  const victorious = heldAmount(state, id, "gainsVictory") > 0 && printed.type === "enemy" && printed.victory == null ? { ...printed, victory: heldAmount(state, id, "gainsVictory") } : printed;
  next = moveCard(next, id, alliesToHandDestination(next, latest, victorious) ?? defeatedDestination(latest, victorious, next), { released: instance.attachments, defeated: byDamage, destroyed: true });
  // Shared engine: the run record tells an enemy location destroyed by damage from one explored by progress (run-facts/play-facts.ts).
  steps.push({ kind: "destroy", targetId: id, ...(byDamage && printed.alsoLocation ? { asEnemy: true as const } : {}) });
  // Destroyed or explored as it was revealed, it loses the Surge still to resolve (families/encounter/defeated-reveal.ts).
  if (explored || byDamage) next = noteDefeatedReveal(next, id);
  next = announceAllyLeft(next, instance, cards);
  next = discardedFromPlay(next, instance, byDamage);
  // "If attached hero leaves play, the players lose the game" (19143:A:3): the hero holds the flag while Wormsbane is attached to it.
  if (printed.leavesPlayLoses || flagged(state, id, "lossOnLeavingPlay")) next = markLoss(next, `${printed.name} left play`);
  return eliminateEmpties(next, steps);
}
