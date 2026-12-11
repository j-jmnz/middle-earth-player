// Rules: vom.smeagol-gollum, rr.player-elimination (data/rules/entries.json); ledger lines 21071:A:2, 21073:A:3. The hero Sméagol of A Shadow in the East (21072) is a hero / enemy card whose enemy side is Gollum (21073):
// Stinker flips him to Gollum, who leaves play as a hero and enters play engaged with his owner, ready; a defeated Gollum flips back to Sméagol under his owner's control, exhausted. The instance keeps the side it does not show
// as `other`, its owner as `owner` and its place among the owner's heroes as `heroSlot`. ALeP 3.333 (docs/scenarios/vengeance-of-mordor.md): a player whose last hero is flipped is not eliminated.
import type { InstructionOf } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import { endLastingOn } from "../../core/lasting.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { inPlay, moveCard } from "../../core/zones.ts";
import { queueEvent } from "../../windows/queue.ts";
import { engageWith } from "../../quest/quest.ts";
import { backInPlace } from "../prisoner/index.ts";
import type { Focus } from "../index.ts";

/** The enemy side of the hero Sméagol (21072:A:2's Stinker flips him to it). */
export const HERO_GOLLUM = "21073";

const NO_TOKENS = { damage: 0, progress: 0, resources: 0, committed: false } as const;

/** A hero that shows its enemy side, in play: its owner keeps a hero in the game (ALeP 3.333). */
export const heroAsEnemy = (card: CardInstance): boolean => card.other != null && card.heroSlot != null && card.owner != null && inPlay(card.zone) && card.zone !== "heroes";

/** FlipHeroToEnemy: the hero in play with the code `hero` shows its enemy side, its tokens discarded, ready and engaged with its owner. */
export function flipHeroToEnemy(state: ScenarioState, instruction: InstructionOf<"FlipHeroToEnemy">, steps: EngineStep[]): ScenarioState {
  const hero = Object.values(state.cards).find((card) => card.code === instruction.hero && card.zone === "heroes" && card.controller != null);
  const controller = hero?.controller;
  if (!hero || controller == null) return state;
  // Engaged with his owner, who may not be the player that controls the hero now (rr.ownership-and-control).
  const owner = hero.owner ?? controller;
  const slot = Math.max(0, state.seats[controller]?.heroes.indexOf(hero.id) ?? 0);
  // The hero leaves play and the enemy enters it: an effect that lasted on the hero ends (heroes and engaged are both in play, so moveCard keeps them).
  const turned = updateCard(endLastingOn(state, hero.id), hero.id, { ...NO_TOKENS, code: instruction.code, other: hero.code, owner, heroSlot: slot, exhausted: false });
  return queueEvent(engageWith(turned, owner, hero.id, steps), { trigger: "flippedOver", seat: null, cardId: hero.id });
}

/** FlipEnemyToHero: the source enemy, a flipped hero, shows its hero side again among its owner's heroes, exhausted, with no tokens. Nothing happens for an owner out of the game. */
export function flipEnemyToHero(state: ScenarioState, instruction: InstructionOf<"FlipEnemyToHero">, focus: Focus): ScenarioState {
  const card = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  const seat = card?.owner;
  if (!card || seat == null || card.other !== instruction.code || card.zone === "removed" || state.seats[seat]?.eliminated) return state;
  const back = updateCard(moveCard(state, card.id, { zone: "heroes", seat }), card.id, { ...NO_TOKENS, code: instruction.code, other: undefined, owner: undefined, heroSlot: undefined, controller: seat, exhausted: true, face: "up" });
  const placed = card.heroSlot == null ? back : backInPlace(back, seat, card.id, card.heroSlot);
  return queueEvent(placed, { trigger: "flippedOver", seat: null, cardId: card.id });
}
