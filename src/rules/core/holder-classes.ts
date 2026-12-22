// Rules: rr.lasting-effects, rr.attachment-cards (data/rules/entries.json).
import type { ModifierStat, ModifierUntil } from "../../catalog/boundary.ts";

import { cardTypeOf, isCharacterType, printedOf, type PrintedCard, isPlayerCard } from "./printed.ts";
import type { CardInstance, Modifier, ScenarioState } from "./state.ts";
import { flagged, inPlay, modifierActive } from "./state.ts";
import { isMordorHolder, mordorHeldBy } from "../families/mordor/held.ts";
import { traitWords } from "../families/alliance/widen.ts";

// The holder of a modifier on every ally in play, now and entering play later: an encounter card's lasting effect
// (rr.lasting-effects, 141071:A:1). It stands in the modifier's instance id.
export const ALLIES_CLASS = "allies";
// The same for every character, hero or ally ("Until the end of the round, characters cannot be readied by player card effects", 19020:A:2).
export const CHARACTERS_CLASS = "characters";
// The same for every hero, now and entering play later ("Until the end of the game, heroes cannot be healed", 502004:B:4): an encounter card's lasting effect binds the heroes that arrive after it (rr.lasting-effects).
export const HEROES_CLASS = "everyHero";
// The same for every enemy and location in the staging area, whether it was there when the effect began or arrives later ("Each enemy and each location in the staging area gets +1 Threat until the end of the phase", 19167:A:1).
export const STAGING_CLASS = "stagingCards";
// The same for the locations in the staging area only ("each location in the staging area gains Archery 1 until the end of the round", 906807:A:1).
export const STAGING_LOCATIONS_CLASS = "stagingLocations";
// The staging area's enemies and locations with one printed Trait, now and arriving later ("each Ship location in the staging area gets +1 Threat until the end of the phase", 145040:A:2): the holder is `stagingCards:` and the Trait.
const TRAITED_STAGING = `${STAGING_CLASS}:`;
export const traitedStaging = (trait: string): ClassHolder => `${TRAITED_STAGING}${trait}`;
// The locations in play (the staging area and the active location) with one printed Trait, now and arriving later ("Each Emyn Muil location gets +2 Threat until the end of the round", 900707:A:2; rr.lasting-effects, faq.lasting-effects): the holder is `locationsInPlay:` and the Trait (no Trait: every location in play, "Each location gets +1 Threat until the end of the round", 500033:A:2).
const TRAITED_LOCATIONS = "locationsInPlay:";
export const traitedLocations = (trait: string): ClassHolder => `${TRAITED_LOCATIONS}${trait}`;
// The same for every enemy in play, staged or engaged, whether it was there when the effect began or arrives later ("each enemy gets -20 engagement cost and +2 Attack until the end of the round", 143041:A:2).
export const ENEMIES_CLASS = "enemies";
// The locations in the staging area that are damaged now, whether damaged when the effect began or later; a healed location, or one that leaves the staging area, is no longer held ("each damaged location in the staging area gets +1 Threat until the end of the phase", 903506:A:1; faq.lasting-effects).
export const DAMAGED_STAGING_LOCATIONS_CLASS = "damagedStagingLocations";
// The same for every character that is damaged now, whether it was damaged when the effect began or is damaged later; a healed character is no longer held ("treat each damaged character's text box as if it were blank", 143061:A:2, FAQ 1.55).
export const DAMAGED_CHARACTERS_CLASS = "damagedCharacters";
// The same for every character that is committed to the quest, now and committing later ("Each questing character gets -1 Willpower until the end of the phase", 04022:A:1; faq.lasting-effects): a character that commits after the effect resolved is held too, one removed from the quest is not.
export const QUESTING_CHARACTERS_CLASS = "questingCharacters";
// The enemies in play with one printed Trait, now and arriving later ("each Harad enemy gets +1 Attack until the end of the round", 144029:A:1: the Harad deck's enemies arrive after it): the holder is `enemies:` and the Trait.
const TRAITED_ENEMIES = `${ENEMIES_CLASS}:`;
export const traitedEnemies = (trait: string): ClassHolder => `${TRAITED_ENEMIES}${trait}`;
// The characters one seat controls, now and entering play later ("each character you control gets -1 Willpower, -1 Attack, and -1 Defense until the end of the round", 145028:A:2): the holder is `ownCharacters:` and the seat.
const OWN_CHARACTERS = "ownCharacters:";
export const ownCharacters = (seat: number): ClassHolder => `${OWN_CHARACTERS}${seat}`;
// The enemies in an engagement area with one seat, now and engaging later ("Each enemy engaged with you gets +1 Attack until the end of the phase", 903107:A:2; faq.lasting-effects): the holder is `engagedEnemies:` and the seat. A staging enemy that is only considered engaged is not held.
const ENGAGED_ENEMIES = "engagedEnemies:";
export const engagedEnemies = (seat: number): ClassHolder => `${ENGAGED_ENEMIES}${seat}`;
// The attachments a player controls, wherever attached, now and entering play later ("attachments cannot ready until the end of the round", 303093:A:1; an encounter attachment is not held).
export const PLAYER_ATTACHMENTS_CLASS = "playerAttachments";
export type ClassHolder = typeof HEROES_CLASS | typeof PLAYER_ATTACHMENTS_CLASS | typeof ALLIES_CLASS | typeof CHARACTERS_CLASS | typeof STAGING_CLASS | typeof STAGING_LOCATIONS_CLASS | typeof DAMAGED_STAGING_LOCATIONS_CLASS | typeof ENEMIES_CLASS | typeof DAMAGED_CHARACTERS_CLASS | typeof QUESTING_CHARACTERS_CLASS | `enemies:${string}` | `locationsInPlay:${string}` | `stagingCards:${string}` | `ownCharacters:${number}` | `engagedEnemies:${number}`;

export const isTraitedStaging = (id: string): boolean => id.startsWith(TRAITED_STAGING);
export const isTraitedLocations = (id: string): boolean => id.startsWith(TRAITED_LOCATIONS);

/** Whether a holder id is the class of the enemies with one Trait (`enemies:Harad`). */
export const isTraitedEnemies = (id: string): boolean => id.startsWith(TRAITED_ENEMIES);

// Whether a modifier's holder id names a class of cards rather than one card.
export function isClassHolder(id: string): id is ClassHolder {
  return id === ALLIES_CLASS || id === HEROES_CLASS || id === CHARACTERS_CLASS || id === STAGING_CLASS || id === STAGING_LOCATIONS_CLASS || id === DAMAGED_STAGING_LOCATIONS_CLASS || id === ENEMIES_CLASS || id === DAMAGED_CHARACTERS_CLASS || id === QUESTING_CHARACTERS_CLASS || id === PLAYER_ATTACHMENTS_CLASS || isTraitedEnemies(id) || isTraitedStaging(id) || isTraitedLocations(id) || id.startsWith(OWN_CHARACTERS) || id.startsWith(ENGAGED_ENEMIES);
}

/** Whether the card has a Trait now, the ones it gained included (hasTrait, interpret/conditions.ts): the caller that has the printed cards builds it. Without one a class named by a Trait reads the printed Traits. */
export type TraitCheck = (trait: string) => boolean;

// A location by the classes named for locations: the type, or the second type of an enemy that is also a location (307081:A:1), engaged ones included.
const isPlace = (instance: CardInstance, printed: PrintedCard): boolean => cardTypeOf(instance, printed) === "location" || printed.alsoLocation === true;

// Whether a modifier is held by this card: by its id, or by a class it belongs to. `has`: the Traits the card has now, for a class named by a Trait.
export function heldBy(modifier: { instanceId: string }, instance: CardInstance, printed: PrintedCard, has?: TraitCheck): boolean {
  if (modifier.instanceId === instance.id) return true;
  if (!inPlay(instance.zone)) return false;
  if (isMordorHolder(modifier.instanceId)) return mordorHeldBy(modifier.instanceId, instance, printed);
  const traited = (trait: string): boolean => (has ?? ((name: string) => traitWords(name).some((word) => printed.traits.includes(word))))(trait);
  if (modifier.instanceId === ALLIES_CLASS) return cardTypeOf(instance, printed) === "ally";
  if (modifier.instanceId === HEROES_CLASS) return instance.zone === "heroes";
  if (modifier.instanceId === STAGING_CLASS) return instance.zone === "staging" && (cardTypeOf(instance, printed) === "enemy" || isPlace(instance, printed));
  if (modifier.instanceId === STAGING_LOCATIONS_CLASS) return instance.zone === "staging" && isPlace(instance, printed);
  if (modifier.instanceId === DAMAGED_STAGING_LOCATIONS_CLASS) return instance.zone === "staging" && instance.damage > 0 && isPlace(instance, printed);
  if (isTraitedStaging(modifier.instanceId)) return instance.zone === "staging" && (cardTypeOf(instance, printed) === "enemy" || isPlace(instance, printed)) && traited(modifier.instanceId.slice(TRAITED_STAGING.length));
  if (isTraitedLocations(modifier.instanceId)) return (instance.zone === "staging" || instance.zone === "activeLocation" || (printed.alsoLocation === true && instance.zone === "engaged")) && isPlace(instance, printed) && (modifier.instanceId === TRAITED_LOCATIONS || traited(modifier.instanceId.slice(TRAITED_LOCATIONS.length)));
  if (modifier.instanceId === ENEMIES_CLASS) return cardTypeOf(instance, printed) === "enemy";
  if (isTraitedEnemies(modifier.instanceId)) return cardTypeOf(instance, printed) === "enemy" && traited(modifier.instanceId.slice(TRAITED_ENEMIES.length));
  if (modifier.instanceId.startsWith(OWN_CHARACTERS)) return instance.controller === Number(modifier.instanceId.slice(OWN_CHARACTERS.length)) && (instance.zone === "heroes" || isCharacterType(printed));
  if (modifier.instanceId.startsWith(ENGAGED_ENEMIES)) return instance.zone === "engaged" && instance.controller === Number(modifier.instanceId.slice(ENGAGED_ENEMIES.length)) && cardTypeOf(instance, printed) === "enemy";
  if (modifier.instanceId === PLAYER_ATTACHMENTS_CLASS) return instance.controller != null && cardTypeOf(instance, printed) === "attachment";
  if (modifier.instanceId === QUESTING_CHARACTERS_CLASS) return instance.committed && (instance.zone === "heroes" || isCharacterType(printed));
  if (modifier.instanceId === DAMAGED_CHARACTERS_CLASS) return instance.damage > 0 && (instance.zone === "heroes" || isCharacterType(printed));
  return modifier.instanceId === CHARACTERS_CLASS && (instance.zone === "heroes" || isCharacterType(printed));
}

// The sum of a number modifier the card holds, by its id or by a class it belongs to ("Each Harad enemy gains Archery 2 until the end of the round", 144039:A:1: read by archeryTotal for an enemy that arrives later too).
export function heldAmountByClass(state: ScenarioState, instance: CardInstance, printed: PrintedCard, stat: ModifierStat, has?: TraitCheck): number {
  let total = 0;
  for (const modifier of state.modifiers) if (modifier.stat === stat && modifierActive(state, modifier) && heldBy(modifier, instance, printed, has)) total += modifier.amount;
  return total;
}

// A modifier held by a class of cards rather than one card: no card has to exist for it yet.
export function addClassModifier(
  state: ScenarioState,
  holder: ClassHolder,
  sourceId: string,
  stat: ModifierStat,
  amount: number,
  until: ModifierUntil,
): ScenarioState {
  return { ...state, modifiers: [...state.modifiers, { instanceId: holder, sourceId, stat, amount, until }] };
}

// The round and phase a ready happens in, as a card keeps it (readiedIn).
function phaseKey(state: ScenarioState): string {
  return `${state.round}:${state.phase}`;
}

/** The card cannot be readied more than once per phase (readyOncePerPhase, 22134:B:2) and was readied in this one already. */
export function readiedThisPhase(state: ScenarioState, id: string): boolean {
  return state.cards[id]?.readiedIn === phaseKey(state) && flagged(state, id, "readyOncePerPhase");
}

/** The card readies: it is no longer exhausted, and a card readied at most once per phase notes the phase (readyOncePerPhase). */
export function readyPatch(state: ScenarioState, id: string): { exhausted: false; readiedIn?: string } {
  return flagged(state, id, "readyOncePerPhase") ? { exhausted: false, readiedIn: phaseKey(state) } : { exhausted: false };
}

// A card effect cannot ready the card: it cannot ready at all (cannotReady), or only not by card effects (cannotReadyByEffect,
// "characters cannot ready from card effects", 12102:A:1; the refresh phase readies it), or not by player card effects
// (cannotReadyByPlayerCard, on the card or on the class of characters, 19020:A:2). `byPlayer` is the printed cards of the game when
// the effect comes from a player card; without it the player-card bar does not apply.
export function readyBarred(state: ScenarioState, id: string, byPlayer?: ReadonlyMap<string, PrintedCard>, has?: TraitCheck, cards?: ReadonlyMap<string, PrintedCard>): boolean {
  if (flagged(state, id, "cannotReady") || flagged(state, id, "cannotReadyByEffect") || readiedThisPhase(state, id)) return true;
  const card = state.cards[id];
  const known = byPlayer ?? cards;
  if (known == null || card == null) return false;
  const printed = printedOf(known, card.code);
  // "Attachments cannot ready until the end of the round" (303093:A:1) is held by the class of the attachments the players control, now and entering play later: it bars a ready from any source, `cards` (the printed cards of the game) says what a class holds when `byPlayer` is not given.
  return flaggedByClass(state, card, printed, "cannotReady", has) || (byPlayer != null && flaggedByClass(state, card, printed, "cannotReadyByPlayerCard", has));
}

/** A flag modifier the card holds by its id or by a class it belongs to (`cannotQuest` on every character one seat controls, 00018:B:3). */
export function flaggedByClass(state: ScenarioState, instance: CardInstance, printed: PrintedCard, stat: ModifierStat, has?: TraitCheck): boolean {
  return state.modifiers.some((modifier) => modifier.stat === stat && modifier.amount > 0 && modifierActive(state, modifier) && heldBy(modifier, instance, printed, has));
}

/** A modifier a player card gives: its source is a player card (an attachment's bonus, a hero's ability, an event). */
export function fromPlayerCard(state: ScenarioState, modifier: Modifier, cards: ReadonlyMap<string, PrintedCard>): boolean {
  const source = state.cards[modifier.sourceId];
  return source != null && isPlayerCard(printedOf(cards, source.code));
}
