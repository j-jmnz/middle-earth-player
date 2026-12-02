// Rules: rr.attachment-cards, rr.destroy, rr.quest-advancement, rr.blank, rr.in-play-and-out-of-play (data/rules/entries.json).
//
// The attachments family's hooks in the engine's lowest layers (keywords.ts, quest.ts, listen.ts, constant-records.ts): what
// happens to the cards attached to a host that is destroyed or defeated, a Guarded attachment whose guard leaves play, and a
// card whose text box is blank. Kept free of engine imports beyond the state, the card readers of core and the Orcs' raise of the staging area's Threat (haradrim/orcs-values.ts, a reader of the state), so those modules can call it.
import { queueEvent } from "../../windows/queue.ts";
import { CHARACTERS_CLASS, DAMAGED_CHARACTERS_CLASS, heldBy } from "../../core/holder-classes.ts";
import { isLocationCard, printedOf, type PrintedCard } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, inPlay, modifierActive, updateCard } from "../../core/state.ts";
import { orcsStagingRaise } from "../haradrim/orcs-values.ts";
import { firstHandRaise } from "../ring-maker/nightmare-bars.ts";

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

export function registerHostListeners(ctx: { cards: object; effects: readonly { cardCode: string; trigger?: string }[] }): void {
  if (HOST_LISTENERS.has(ctx.cards)) return;
  HOST_LISTENERS.set(ctx.cards, new Set(ctx.effects.filter((effect) => effect.trigger === "hostDefeated").map((effect) => effect.cardCode)));
}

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
  // A player card lying on a Nameless enemy has no title and no game text (rr.attachment-cards).
  if (instance?.nameless === true && instance.zone === "attached") return true;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "blankText" || modifier.amount <= 0 || !modifierActive(state, modifier)) continue;
    if (modifier.instanceId === id || (instance != null && cards != null && (modifier.instanceId === CHARACTERS_CLASS || modifier.instanceId === DAMAGED_CHARACTERS_CLASS) && heldBy(modifier, instance, printedOf(cards, instance.code)))) return true;
  }
  return false;
}

// The total Threat in the staging area less the table's lessStagingThreat modifiers ("reduce the total Threat in the staging
// area by X"), not below 0.
export function withStagingThreat(state: ScenarioState, total: number, cards: ReadonlyMap<string, PrintedCard>): number {
  const less = heldAmount(state, "table", "lessStagingThreat");
  // "Raise the total Threat in the staging area by X" (moreStagingThreat, families/dungeon.ts); one counting the allies in a discard pile is read live (faq.lasting-effects), as is the Orcs' area's total Threat (orcsInStagingThreat, 17046:A:1).
  const more = heldAmount(state, "table", "moreStagingThreat") + liveAllyRaise(state, cards) + liveScoutRaise(state, cards) + liveDeadRaise(state) + liveFirstHandRaise(state) + orcsStagingRaise(state, cards) + firstHandRaise(state);
  return less === 0 && more === 0 ? total : Math.max(0, total + more - less);
}

// The live part of the table's moreStagingThreat that counts the damage tokens on Dead Villagers (06069, 902406:A:1): 1 for each token, for each such modifier while it holds.
function liveDeadRaise(state: ScenarioState): number {
  const raises = state.modifiers.filter((modifier) => modifier.stat === "moreStagingThreat" && modifier.liveDeadDamage === true && modifierActive(state, modifier)).length;
  if (raises === 0) return 0;
  const dead = Object.values(state.cards).find((instance) => instance.code === "06069" && inPlay(instance.zone));
  return raises * (dead?.damage ?? 0);
}

// The live part of the table's moreStagingThreat that counts the cards in the first player's hand (903607:A:1), for each such modifier while it holds.
function liveFirstHandRaise(state: ScenarioState): number {
  const raises = state.modifiers.filter((modifier) => modifier.stat === "moreStagingThreat" && modifier.liveFirstHand === true && modifierActive(state, modifier)).length;
  return raises === 0 ? 0 : raises * (state.seats[state.firstPlayer]?.hand.length ?? 0);
}

// The live part of the table's moreStagingThreat that counts Scout enemies (00013:A:1): 1 for each enemy with the Scout trait in the staging area or engaged with a player, for each such modifier while it holds.
function liveScoutRaise(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>): number {
  const raises = state.modifiers.filter((modifier) => modifier.stat === "moreStagingThreat" && modifier.liveScouts === true && modifierActive(state, modifier)).length;
  if (raises === 0) return 0;
  let scouts = 0;
  for (const instance of Object.values(state.cards)) {
    if ((instance.zone === "staging" || instance.zone === "engaged") && printedOf(cards, instance.code).type === "enemy" && printedOf(cards, instance.code).traits.includes("Scout")) scouts += 1;
  }
  return raises * scouts;
}

// The live part of the table's moreStagingThreat: 1 for each ally in the discard pile of the seat a RaiseStagingThreat `live` named, while it holds.
function liveAllyRaise(state: ScenarioState, cards: ReadonlyMap<string, PrintedCard>): number {
  let total = 0;
  for (const modifier of state.modifiers) {
    if (modifier.stat !== "moreStagingThreat" || modifier.allyDiscardSeat == null || !modifierActive(state, modifier)) continue;
    for (const id of state.seats[modifier.allyDiscardSeat]?.discard ?? []) {
      const instance = state.cards[id];
      if (instance && printedOf(cards, instance.code).type === "ally") total += 1;
    }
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
  let next = state;
  for (const attachmentId of host.attachments) {
    const attached = state.cards[attachmentId];
    if (!isLocation && printedOf(cards, attached?.code ?? "").type !== "objective") continue;
    next = queueEvent(next, { trigger, seat: state.firstPlayer, cardId: attachmentId, subject: hostId, explored });
  }
  return next;
}
