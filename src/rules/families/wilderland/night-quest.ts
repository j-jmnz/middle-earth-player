// Rules: emce.side-quests, emce.side-quests-in-play (data/rules/entries.json). The reads of the encounter side quests that the quest code shares: whether the game has a side quest deck, the side quests in the staging area, the current quest and the progress placed on it.
// Pure helpers over the state, with no import of the combat or the frames, so the quest code (rules/quest/quest.ts) can read them.
import { currentCause, ruleCause, type Cause } from "../../core/cause.ts";
import { questingCapRoom } from "../mordor/stage-cap.ts";
import type { EngineStep } from "../../core/intents.ts";
import { modifiedStat } from "../../core/keywords.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { capMainOnly, noteQuestPlaced, sideQuestRoom } from "../caves/progress.ts";
import { ceilingRoom } from "../eorl/ceiling.ts";
import { NAMED_PILES, pileDealt } from "../../core/piles.ts";
import { cardTypeOf, hasQuestPoints, isQuestCardType, isSideQuestType, printedOf } from "../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { noteProgressPlaced, reduceQuestProgress } from "../angmar/progress.ts";
import { absorbFirst } from "../quest/blizzard.ts";
import { cancelQuestProgress } from "../sea/bridge.ts";

/** The game deals encounter side quests, in a side quest deck of its own (emce.side-quests) or in its encounter deck (mec108.side-quests, `sideQuests`): the other games never read any of this. */
export function hasSideQuests(state: Pick<ScenarioState, "piles" | "sideQuests">): boolean {
  return state.sideQuests === true || pileDealt(state, NAMED_PILES.sideQuests.deck);
}

/** The start of a game that deals an encounter side quest outside a side quest deck notes it (`sideQuests`); a game with the deck, or with none, is left as it is. */
export function markSideQuests(state: ScenarioState, cards: ReduceContext["cards"]): ScenarioState {
  if (hasSideQuests(state) || !Object.values(state.cards).some((card) => cards.get(card.code)?.type === "encounter-side-quest")) return state;
  return { ...state, sideQuests: true };
}

/** A side quest card, encounter or player: a player side quest in play lies in the staging area like an encounter one (The Lost Realm rules, mec108.side-quests-in-play). */
export const isSideQuest = (state: ScenarioState, id: string, ctx: Pick<ReduceContext, "cards">): boolean => {
  const card = state.cards[id];
  return card != null && isSideQuestType(cardTypeOf(card, printedOf(ctx.cards, card.code)));
};

/** The side quests in the staging area, in the order they were added. */
export function stagedSideQuests(state: ScenarioState, ctx: Pick<ReduceContext, "cards">): string[] {
  return state.staging.filter((id) => isSideQuest(state, id, ctx));
}

/** The main quest card cannot be the current quest in the quest phase while it holds `cannotBeCurrentQuest` ("During the quest phase, Secrets of Rhudaur cannot be chosen as the current quest", 10094:B:3): a side quest chosen at the start of the phase is the current quest, or the phase has none. */
export function mainQuestBarred(state: ScenarioState): boolean {
  return state.phase === "Quest" && state.questStage != null && flagged(state, state.questStage, "cannotBeCurrentQuest");
}

/** Whether no progress is placed on the current quest now ("no progress can be placed on the current quest this round", 906007:A:1; faq.lasting-effects): the table flag `noProgressOnCurrentQuest` follows the current quest as it changes. With `stageId`, on that main quest stage, which is the current quest while no side quest is; without it, on whatever the current quest is, a side quest too, and the active location's share first as well. */
export function currentQuestBarred(state: ScenarioState, stageId?: string): boolean {
  return flagged(state, "table", "noProgressOnCurrentQuest") && (stageId == null || (stageId === state.questStage && currentSideQuest(state) == null));
}

/** The quest card that is the current quest now: the side quest chosen until the end of the phase, else the main quest card; null in the quest phase when the main quest card is barred and no side quest was chosen. */
export function currentQuestId(state: ScenarioState): string | null {
  return currentSideQuest(state) ?? (mainQuestBarred(state) ? null : state.questStage);
}

/** The quest points a side quest needs to be full, as modified now, or null when it prints none. */
export function sideQuestPoints(state: ScenarioState, quest: CardInstance, cards: ReduceContext["cards"]): number | null {
  return hasQuestPoints(printedOf(cards, quest.code)) ? modifiedStat(state, quest, "questPoints", cards) : null;
}

/** The side quest that is the current quest until the end of the phase, or null (emce.side-quests-in-play). */
export function currentSideQuest(state: ScenarioState): string | null {
  if (!hasSideQuests(state)) return null;
  return state.staging.find((id) => flagged(state, id, "currentQuest")) ?? null;
}

/**
 * Progress that is left after the active locations is placed on the current side quest instead of the main quest card (emce.side-quests-in-play, mec108.side-quests-in-play): it takes what it needs to be full and the rest is discarded, never placed on any other quest card. Returns the
 * state and the progress still to place (all of it when no side quest is the current quest). A full side quest is defeated by the sweep (defeatFullSideQuests), once the effect that placed the progress is done. "No more than 3 progress tokens can be placed on the current quest each
 * round" (09023:A:1) bounds what a side quest takes as it does the main quest (`sideQuestRoom`, families/caves/progress.ts), and what it takes (not the room left) counts toward the round's tally. A side quest that holds `progressRemovesDamage` (Protect the Innocent, 10158:A:2) takes the progress as
 * damage removed from it instead: no more than it holds, the rest is lost, and only the damage removed counts toward the tally.
 */
export function placeOnCurrentSideQuest(from: ScenarioState, wanted: number, cards: ReduceContext["cards"], steps: EngineStep[], progressCause?: Cause): { state: ScenarioState; remaining: number } {
  const id = currentSideQuest(from);
  // Progress that would be placed on a quest card first fills the sponges in the staging area (Forbidden Descent, 10101:A:1); with no side quest current it goes on to the main quest card.
  const absorbed = id ? absorbFirst(from, id, wanted, cards, steps) : { state: from, remaining: wanted };
  const absorbedState = absorbed.state;
  // Each Orc Grunts in play reduces the progress placed on the current side quest by 1 (10130:A:2); with none current the main quest card reduces it (quest.ts putOnStage).
  const reduced = id ? reduceQuestProgress(absorbedState, absorbed.remaining) : absorbed.remaining;
  // Umbar Bridge's cancel (905405:A:1) and Cobas Haven's cap (905301:A:4) read the current quest, a side quest included.
  const capped = id ? cancelQuestProgress(absorbedState, reduced) : { state: absorbedState, amount: reduced };
  const state = capped.state;
  const amount = capped.amount;
  if (amount <= 0) return { state, remaining: 0 };
  const quest = id ? state.cards[id] : undefined;
  if (!id || !quest) return { state, remaining: amount };
  // "Progress cannot be placed on this quest" (22092:A:3): progress a side quest cannot take is lost, not queued.
  if (flagged(state, id, "noProgressPlaced")) return { state, remaining: 0 };
  // A side quest that cannot hold more than X progress (Defend the Beacon, 300070:B:2) takes what its ceiling leaves.
  // Whether the progress is "a result of questing successfully" is the cause placeQuestProgress decided, as for the main quest; a caller with none reads the active cause (Well-lit Hall, 301014).
  const cause = progressCause ?? currentCause(steps, ruleCause("emce.side-quests-in-play"));
  const room = Math.min(amount, sideQuestRoom(state), ceilingRoom(state, id), questingCapRoom(state, cause));
  // A cap held for the main quest alone (Torech Gorgor Patrol) counts none of the progress a side quest takes.
  const note = (next: ScenarioState, placed: number): ScenarioState => (capMainOnly(next) ? next : noteQuestPlaced(next, placed));
  if (room <= 0) return { state, remaining: 0 };
  if (flagged(state, id, "progressRemovesDamage")) {
    const removed = Math.min(room, quest.damage);
    if (removed > 0) steps.push({ kind: "damage", targetId: id, amount: -removed, cause: ruleCause("mec108.side-quests-in-play") });
    return { state: note(removed > 0 ? updateCard(state, id, { damage: quest.damage - removed }) : state, removed), remaining: 0 };
  }
  const points = sideQuestPoints(state, quest, cards);
  const placed = points == null ? room : Math.min(room, Math.max(0, points - quest.progress));
  if (placed <= 0) return { state, remaining: 0 };
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("emce.side-quests-in-play") });
  return { state: noteProgressPlaced(note(updateCard(state, id, { progress: quest.progress + placed }), placed), id, placed), remaining: 0 };
}

/** Whether the card is a quest card or a side quest: damage it deals is no "non-quest effect" (Dagnir's cap, 19074:A:2). */
export function isQuestSource(state: ScenarioState, sourceId: string | null, ctx: Pick<ReduceContext, "cards">): boolean {
  const type = sourceId ? printedOf(ctx.cards, state.cards[sourceId]?.code ?? "").type : null;
  return type != null && isQuestCardType(type);
}

