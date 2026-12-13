// Rules: rr.in-play-and-out-of-play, rr.forced (data/rules/entries.json).
//
// What moveCard (core/zones.ts) announces when a card leaves play, and so what leavePlay (moves.ts) must not announce again.
import { flagged, heldHero, hostsCaptives, type CardInstance, type ScenarioState } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { EAVES_OF_MIRKWOOD } from "../alep-standalone/siege/areas.ts";

// A player card that leaves play is announced to the abilities that hear it ("After ~ leaves play", "After a character leaves play").
// An ally a guard holds in the staging area (Arwen under Goblin Gate, `guardedAlly`) leaves play the same way.
// An attachment announces it like any card in play (rr.in-play-and-out-of-play): Fallen into Evil, discarded while a hero is fallen, returns the hero ("If Fallen into Evil is discarded, return attached hero to its owner's control", 142083:A:1).
function leavesAsPlayerCard(before: ScenarioState, card: CardInstance): boolean {
  return card.zone === "play" || card.zone === "heroes" || card.zone === "attached" || (card.zone === "staging" && before.modifiers.length > 0 && flagged(before, card.id, "guardedAlly"));
}

// An enemy or location in the staging area, an engaged row or the active location is announced when it leaves play in any way:
// - while it holds a hero or ally (Carried Away, 18074:B:2; the captives of Cirith Gurat): only a game that holds such a captive asks. `held` is the table the captives are read on.
// - while it holds `leavingAnnounced`: a Forced effect reads the enemies left in play ("If the players are on stage 3 and all remaining enemies have the printed Rat trait, discard Brown Water Rats from play", 900204:A:2).
function leavesAsHost(before: ScenarioState, held: ScenarioState, card: CardInstance): boolean {
  if (!hostsCaptives(card.zone)) return false;
  if (before.modifiers.length > 0 && flagged(before, card.id, "leavingAnnounced")) return true;
  return Object.values(held.cards).some((other) => heldHero(other) && other.host === card.id);
}

/** Whether moveCard announces as `leftPlay` that the card, in play on `before`, leaves play. An explored location is announced where it is explored (quest/stage-reveal.ts), every other encounter card by leavePlay (moves.ts). */
export function moveAnnouncesLeaving(before: ScenarioState, id: string): boolean {
  const card = before.cards[id];
  return card != null && (leavesAsPlayerCard(before, card) || leavesAsHost(before, before, card));
}

/** The events of a card that left play, queued on `moved`, the table without it: `card` is the card as it was in play on `before`. */
export function announceLeaving(before: ScenarioState, moved: ScenarioState, card: CardInstance): ScenarioState {
  let next = moved;
  // A card no player controls that was not attached (an ally objective committed or guarded in the staging area, Celador) left as the character it was: `asCharacter` (windows/listen.ts, leftAsCharacter).
  const unowned = card.controller == null && card.host == null ? { asCharacter: true as const } : {};
  if (leavesAsPlayerCard(before, card)) next = queueEvent(next, { trigger: "leftPlay", seat: card.controller, cardId: card.id, ...unowned });
  // In The Siege of Erebor Eaves of Mirkwood leaving a staging area is announced, for its own Forced effect (502022:A:2). A card that holds the sponge (Forbidden Descent, 10101:A:2) leaves play from the staging area: announced to its own Forced effect, whether it was explored there by progress or discarded.
  if (card.zone === "staging" && (flagged(before, card.id, "progressSponge") || (before.siege != null && card.code === EAVES_OF_MIRKWOOD))) next = queueEvent(next, { trigger: "leftStagingArea", seat: null, cardId: card.id });
  if (leavesAsHost(before, moved, card)) next = queueEvent(next, { trigger: "leftPlay", seat: null, cardId: card.id });
  return next;
}
