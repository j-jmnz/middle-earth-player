// Rules: rr.attachment-cards, rr.cannot, rr.shadow-effects, rr.removed-from-game, rr.in-play-and-out-of-play, rr.replacement-effects, mec108.thaurdir, mec108.side-quests-in-play, mec108.reanimated-dead (data/rules/entries.json); ledger lines 904309:A:1, 904309:A:2, 904408:A:1, 904408:A:2,
// 904503:A:1, 904506:A:3, 904509:A:3, 904502:A:1 (docs/scenarios/angmar-awakened/, Nightmare).
// What the Angmar Awakened Nightmare decks add to the nightmare family: the attachments that go onto Thaurdir or the main quest, the shadow cards one enemy hands to another, and the side quest that returns to the encounter discard pile when defeated.
import type { Condition, Instruction } from "../../../catalog/boundary.ts";

import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { attachTo, moveCard, shadowCards } from "../../core/zones.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Scope } from "../../interpret/conditions.ts";
import { lastPicked, runPlayerVerb } from "../../interpret/player-verbs.ts";
import type { EngineStep } from "../../core/intents.ts";
import { enemiesInPlay } from "../angmar/shadows.ts";
import { markPicked } from "../play/refs.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/**
 * AttachCard: the card attaches faceup to its host, though the host prints "Cannot have attachments" (the card's own order wins: Thaurdir, docs/scenarios/angmar-awakened/deadmens-dike.md, reading 1). The card is the source (a treachery being revealed, or a shadow
 * card whose effect is resolving), or with `code` the attacker's shadow card of that code, still dealt to it or already in the encounter discard pile (the instruction runs once the attack ends, with the attacker as source). The host is the card in play with the title
 * `name` (staging area or engaged), or the main quest card. With no host or no card nothing happens.
 */
export function attachCard(state: ScenarioState, instruction: Verb<"AttachCard">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const host = instruction.to === "mainQuest" ? (state.questStage ? state.cards[state.questStage] : undefined) : Object.values(state.cards).find((card) => (card.zone === "staging" || card.zone === "engaged") && printedOf(ctx.cards, card.code).name === instruction.name);
  const source = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!host || !source) return state;
  let id: string | undefined = source.id;
  if (instruction.code != null) {
    const here = [...shadowCards(source), ...Object.values(state.cards).filter((card) => card.zone === "shadow" && card.host === source.id).map((card) => card.id)];
    id = [...here, ...[...state.encounterDiscard].reverse()].find((candidate) => state.cards[candidate]?.code === instruction.code && (state.cards[candidate]?.zone === "shadow" || state.cards[candidate]?.zone === "encounterDiscard"));
  }
  if (!id || !state.cards[id] || id === host.id) return state;
  const moved = updateCard(moveCard(state, id, { zone: "attached" }), id, { host: null });
  return updateCard(attachTo(moved, id, host.id), id, { face: "up", controller: null });
}

/** TransferShadows: each shadow card dealt to the source enemy is dealt, facedown and in the same order, to the enemy the effect picked last, in play. */
export function transferShadows(state: ScenarioState, focus: Focus): ScenarioState {
  const from = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  const to = state.cards[lastPicked(state)];
  if (!from || !to || to.id === from.id || !inPlay(to.zone)) return state;
  let next = state;
  for (const id of shadowCards(from)) next = updateCard(moveCard(next, id, { zone: "shadow", enemyId: to.id }), id, { face: "down" });
  return next;
}

/** HealEnemies: all damage comes off each enemy in play with the Trait, the staging area's first, through the Heal verb so a heal that is blocked or announced is read as any other. */
export function healEnemies(state: ScenarioState, instruction: Verb<"HealEnemies">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  for (const id of enemiesInPlay(state, ctx, instruction.trait)) next = runPlayerVerb(markPicked(next, id), { verb: "Heal", all: true, target: "picked" }, focus, ctx, steps) ?? next;
  return next;
}

/** Whether the side quest's record holds the marker `DiscardWhenDefeated`: it goes to the encounter discard pile when defeated, not the victory display. */
export function discardsWhenDefeated(ctx: ReduceContext, code: string): boolean {
  return effectsOf(ctx, code).some((effect) => effect.instructions.some((instruction) => instruction.verb === "DiscardWhenDefeated"));
}

/** The conditions `eventsPlayedThisRound` (the actor played at most `max` events from the hand this round, the one just played included) and `sideQuestDefeated` (a card that flipped over on its defeat notes the side quest with the title). Null for any other condition. */
export function eventCondition(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  if (condition.kind === "sideQuestDefeated") return Object.values(state.cards).some((card) => card.other != null && printedOf(ctx.cards, card.other).name === condition.quest);
  if (condition.kind !== "eventsPlayedThisRound") return null;
  const plays = (state.played ?? []).filter((entry) => entry.round === state.round && entry.seat === scope.actor && printedOf(ctx.cards, entry.code).type === "event");
  return plays.length <= condition.max;
}
