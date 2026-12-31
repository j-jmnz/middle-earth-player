// Rules: rr.attachment-cards, rr.destroy, rr.quest-advancement, rr.blank, rr.in-play-and-out-of-play (data/rules/entries.json).
//
// The attachments family's hooks in the engine's lowest layers (keywords.ts, quest.ts, listen.ts, constant-records.ts): what
// happens to the cards attached to a host that is destroyed or defeated, a Guarded attachment whose guard leaves play, and a
// card whose text box is blank. Kept free of engine imports beyond the state, the card readers of core and the Orcs' raise of the staging area's Threat (haradrim/orcs-values.ts, a reader of the state), so those modules can call it.
import type { Effect } from "../../../catalog/boundary.ts";
import { queueEvent } from "../../windows/queue.ts";
import { CHARACTERS_CLASS, DAMAGED_CHARACTERS_CLASS, heldBy } from "../../core/holder-classes.ts";
import { isLocationCard, printedOf, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, modifierActive, updateCard } from "../../core/state.ts";
import { orcsStagingRaise } from "../haradrim/orcs-values.ts";
import { announceGuardLeaving } from "../eorl/clue-flip.ts";

// The cards attached to a host that an enemy's destruction or a quest card's defeat is announced to: the player cards in play
// (a Guarded attachment it guarded hears `unguarded` instead; an encounter card attached to it has no such ability).
function heldAttachments(state: ScenarioState, hostId: string): string[] {
  return (state.cards[hostId]?.attachments ?? []).filter((id) => {
    const card = state.cards[id];
    return card != null && card.controller != null && inPlay(card.zone);
  });
}

// "When attached enemy is destroyed", "After attached quest card is defeated": each card attached to the host hears it from
// wherever it goes, so this is queued before the host's attachments are released.
// The codes of the cards with a `hostDefeated` record, by card map: registered by the reducer so that a hero's destruction is
// announced only to the attachments that listen for it (an enemy's and a quest card's always are).
const HOST_LISTENERS = new WeakMap<object, ReadonlySet<string>>();

export function registerHostListeners(ctx: { cards: object; effects: readonly { cardCode: string; trigger?: string; subject?: unknown }[] }): void {
  if (HOST_LISTENERS.has(ctx.cards)) return;
  HOST_LISTENERS.set(ctx.cards, new Set(ctx.effects.filter((effect) => effect.trigger === "hostDefeated").map((effect) => effect.cardCode)));
  LEAVING_LISTENERS.set(ctx.cards, new Set(ctx.effects.filter((effect) => hearsOwnLeaving(effect)).map((effect) => effect.cardCode)));
}

/** The events that announce a card's leaving play (its exploring, its destruction, its placing underneath a card): a card's own ability that hears one reads the blank it left with (windows/listen.ts). */
export const LEAVING_EVENTS: ReadonlySet<string> = new Set(["leftPlay", "activeExplored", "locationExplored", "placedUnder", "enemyDestroyed", "characterDestroyed", "leftStagingArea"]);
// The record triggers that hear those events (families/play/hooks.ts triggerHears).
const LEAVING_TRIGGERS: ReadonlySet<string> = new Set([...LEAVING_EVENTS, "enteredOrLeftPlay", "exploredInStaging", "wizardry", "lastGasp"]);
const hearsOwnLeaving = (effect: { trigger?: string; subject?: unknown }): boolean => effect.trigger != null && LEAVING_TRIGGERS.has(effect.trigger) && (effect.subject == null || effect.subject === "self");

// The codes of the cards with a record that hears its own card leave play, by card map: registered with the host listeners, so only those cards note the blank they leave with (noteLeavingBlank).
const LEAVING_LISTENERS = new WeakMap<object, ReadonlySet<string>>();

// `heroCards`: the host is a hero, so only the attachments with a `hostDefeated` record hear it (when the reducer registered them).
export function noteHostDefeated(state: ScenarioState, hostId: string, heroCards?: object): ScenarioState {
  let next = state;
  const listeners = heroCards ? HOST_LISTENERS.get(heroCards) : undefined;
  const heard = (id: string) => listeners == null || listeners.has(state.cards[id]?.code ?? "");
  for (const id of heldAttachments(state, hostId).filter(heard)) next = queueEvent(next, { trigger: "hostDefeated", seat: next.cards[id]?.controller ?? null, cardId: id, other: hostId });
  return next;
}

// A Guarded attachment waits out of play (set aside, under its player's control) on the encounter card that guards it.
export function isGuarded(state: ScenarioState, id: string): boolean {
  const card = state.cards[id];
  return card != null && card.zone === "setAside" && card.host != null;
}

// The guard left play: the attachment is no longer guarded, and its player puts it into play (its `unguarded` record).
export function releaseGuarded(state: ScenarioState, id: string): ScenarioState {
  const card = state.cards[id];
  const host = card?.host ? state.cards[card.host] : undefined;
  if (!card) return state;
  const unlinked = host ? updateCard(state, host.id, { attachments: host.attachments.filter((other) => other !== id) }) : state;
  return queueEvent(updateCard(unlinked, id, { host: null }), { trigger: "unguarded", seat: card.controller, cardId: id });
}

// A card whose printed text box is blank (rr.blank): its own records do not apply while it holds the flag.
// An encounter card's lasting effect on every character (`target: "characters"`) holds for the characters that enter play later too (rr.lasting-effects, 143043:A:1): `cards` reads the card's type.
export function textBlank(state: ScenarioState, id: string, cards: ReadonlyMap<string, PrintedCard>): boolean {
  const instance = state.cards[id];
  if (instance?.prisoner === true) return true;
  // A card in a loot pile is blank except for its cost, sphere and card type (alep.loot-piles): those are printed reads, so the text and the keywords go.
  if (instance?.loot === true) return true;
  // A player card lying on a Nameless enemy has no title and no game text (rr.attachment-cards).
  if (instance?.nameless === true && instance.zone === "attached") return true;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "blankText" || modifier.amount <= 0 || !modifierActive(state, modifier)) continue;
    if (modifier.instanceId === id || (instance != null && cards != null && (modifier.instanceId === CHARACTERS_CLASS || modifier.instanceId === DAMAGED_CHARACTERS_CLASS) && heldBy(modifier, instance, printedOf(cards, instance.code)))) return true;
  }
  return false;
}

/** The records of a card that apply while its text box may be blank (rr.blank): all of them, or only those marked `unblankable`. For the readers that take a card's records directly, not through the constant scan or the listeners. */
export function unblanked(state: ScenarioState, id: string, records: readonly Effect[], cards: ReadonlyMap<string, PrintedCard>): readonly Effect[] {
  return textBlank(state, id, cards) ? records.filter((record) => record.unblankable === true) : records;
}

/**
 * Called where a card leaves play (destroyCard, leavePlay), before its attachments are released: notes whether its printed text box is blank now, so its own abilities that hear it leave play read it as it left
 * (windows/listen.ts). Thrór's Key's blank "doesn't end until after the attached location is discarded", so it stops the location's ability that answers its exploring (ruling 3.060, Warg Lair 03059:A:2).
 */
export function noteLeavingBlank(state: ScenarioState, id: string, cards: ReadonlyMap<string, PrintedCard>): ScenarioState {
  const card = state.cards[id];
  if (!card) return state;
  // A card with no record that hears its own leaving needs no note (every card, when the reducer registered none).
  const listeners = LEAVING_LISTENERS.get(cards);
  if (listeners != null && !listeners.has(card.code) && card.leftBlank !== true) return state;
  const blank = textBlank(state, id, cards);
  if (blank === (card.leftBlank === true)) return state;
  return updateCard(state, id, { leftBlank: blank ? true : undefined });
}

// The total Threat in the staging area less the table's lessStagingThreat modifiers ("reduce the total Threat in the staging
// area by X"), not below 0.
export function withStagingThreat(state: ScenarioState, total: number, cards: ReadonlyMap<string, PrintedCard>): number {
  // One pass over the modifiers (every game reads the staging Threat often): the table's less and more amounts and the counts of the live raises, each a modifier with a flag on it.
  // "Raise the total Threat in the staging area by X" (moreStagingThreat, families/dungeon.ts); one counting the allies in a discard pile, the damage on Dead Villagers (06069, 902406:A:1), the Scout enemies (00013:A:1) or the cards in the first player's hand (903607:A:1)
  // is read live (faq.lasting-effects), as is the Orcs' area's total Threat (orcsInStagingThreat, 17046:A:1).
  let less = 0;
  let more = 0;
  let dead = 0;
  let hand = 0;
  let scouts = 0;
  for (const modifier of state.modifiers) {
    if (modifier.stat === "lessStagingThreat") {
      if (modifier.instanceId === "table" && modifierActive(state, modifier)) less += modifier.amount;
      continue;
    }
    if (modifier.stat !== "moreStagingThreat" || !modifierActive(state, modifier)) continue;
    if (modifier.instanceId === "table") more += modifier.amount;
    if (modifier.liveDeadDamage === true) dead += 1;
    if (modifier.liveFirstHand === true) hand += 1;
    if (modifier.liveScouts === true) scouts += 1;
    if (modifier.allyDiscardSeat != null) more += alliesInDiscard(state, modifier.allyDiscardSeat, cards);
  }
  more += liveRaises(state, cards, dead, hand, scouts) + orcsStagingRaise(state, cards);
  return less === 0 && more === 0 ? total : Math.max(0, total + more - less);
}

// What the live raises count: 1 for each damage token on Dead Villagers, each card in the first player's hand and each Scout enemy in the staging area or engaged, for each modifier that holds.
function liveRaises(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>, dead: number, hand: number, scouts: number): number {
  let total = 0;
  if (dead > 0) total += dead * (Object.values(state.cards).find((instance) => instance.code === "06069" && inPlay(instance.zone))?.damage ?? 0);
  if (hand > 0) total += hand * (state.seats[state.firstPlayer]?.hand.length ?? 0);
  if (scouts > 0) {
    let found = 0;
    for (const instance of Object.values(state.cards)) {
      if ((instance.zone === "staging" || instance.zone === "engaged") && printedOf(cards, instance.code).type === "enemy" && printedOf(cards, instance.code).traits.includes("Scout")) found += 1;
    }
    total += scouts * found;
  }
  return total;
}

// 1 for each ally in the discard pile of the seat a RaiseStagingThreat `live` named.
function alliesInDiscard(state: ScenarioState, seat: number, cards: ReadonlyMap<string, PrintedCard>): number {
  let total = 0;
  for (const id of state.seats[seat]?.discard ?? []) {
    const instance = state.cards[id];
    if (instance && printedOf(cards, instance.code).type === "ally") total += 1;
  }
  return total;
}

// The cards attached to a host that leaves play hear about it, before the host's attachments are released: those attached to a location hear
// `hostLeftPlay` (Elf-stone), and the objectives attached to a destroyed enemy hear `hostDestroyed` ("After attached Troll enemy is destroyed",
// 131042:A:2). Whether a location was explored is decided by the caller, while the attachments still count (rr.explored).
export function announceHostLeaving(state: ScenarioState, hostId: string, cards: ReadonlyMap<string, PrintedCard>, explored: boolean): ScenarioState {
  const host = state.cards[hostId];
  if (!host) return state;
  const printed = printedOf(cards, host.code);
  const isLocation = isLocationCard(printed);
  if (!isLocation && printed.type !== "enemy") return state;
  const trigger = isLocation ? "hostLeftPlay" : "hostDestroyed";
  // The objective this card guards hears that its guard leaves play (families/eorl/clue-flip.ts).
  let next = announceGuardLeaving(state, hostId, explored);
  for (const attachmentId of host.attachments) {
    const attached = state.cards[attachmentId];
    // Shared engine: in The Mirror of Galadriel a Title treachery attached to a Commander hears it too ("When The Witch-king is destroyed", 505038:B:1).
    if (!isLocation && printedOf(cards, attached?.code ?? "").type !== "objective" && state.mirror == null) continue;
    next = queueEvent(next, { trigger, seat: state.firstPlayer, cardId: attachmentId, subject: hostId, ...(state.mirror != null ? { other: hostId } : {}), explored });
  }
  return next;
}
