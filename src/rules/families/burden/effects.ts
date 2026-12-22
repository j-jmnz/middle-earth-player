// Rules: rr.step-3-3, rr.first-player, rr.modifiers, rr.lasting-effects, rr.quest-advancement, rr.timing-of-ability-resolution
// (data/rules/entries.json).
//
// The small encounter effects of Flight to the Ford that no other family has: the quest phase ended early, the first player token
// passed, a stat set until the end of the round, all the progress taken off the quest, and the announcement that progress was
// placed on a card.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { gameReadsOnTrigger } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, updateCard, withMode } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { lastPickedCard } from "../play/refs.ts";
import { listens } from "../encounter/reveal.ts";
import { currentSideQuest } from "../wilderland/night-quest.ts";
import { stepCursor } from "../../interpret/new-steps.ts";
import { withFirstPlayer } from "../fellsummer/fangs/seat.ts";

// The quest phase ends at once (141064:A:2): the staging step reveals no more cards, the committed characters stay exhausted but
// are no longer committed, and the quest is not resolved, so no progress is placed and no threat is raised. The cards already
// being resolved finish first; the phase's last window follows and the travel phase is next. Only during the staging step.
export function endQuestPhase(state: ScenarioState): ScenarioState {
  if (state.mode !== "staging") return state;
  let next: ScenarioState = { ...state, revealCursor: null };
  for (const card of Object.values(state.cards)) if (card.committed) next = updateCard(next, card.id, { committed: false });
  return { ...withMode(next, "resolution"), questResolved: true };
}

// The acting player's quest phase ends while the areas are separate (148004:A:1): the seat reveals no more cards this staging step, its characters stop being committed, and `questEnded` makes the resolution leave its quest out.
// The reveals the seat already made are taken off the cursor's count, so the other seats still reveal theirs. Without separate areas this is the whole phase ending.
export function endOwnQuestPhase(state: ScenarioState, seat: number): ScenarioState {
  if (state.mode !== "staging" || !state.separate) return endQuestPhase(state);
  let next = state;
  const cursor = state.revealCursor;
  if (cursor) {
    const made = Array.from({ length: cursor.index }, (_, at) => cursor.seats[at % Math.max(1, cursor.seats.length)]).filter((index) => index === seat).length;
    next = { ...next, revealCursor: { seats: cursor.seats.filter((index) => index !== seat), index: Math.max(0, cursor.index - made) } };
  }
  for (const card of Object.values(state.cards)) if (card.committed && card.controller === seat) next = updateCard(next, card.id, { committed: false });
  return { ...next, questEnded: [...(state.questEnded ?? []), seat] };
}

// The first player token goes to the next player in the game (rr.first-player); with no other player it stays. The token passing
// is announced as at the end of the refresh phase.
export function passFirstPlayer(state: ScenarioState): ScenarioState {
  if (flagged(state, "table", "firstPlayerLocked") && !state.seats[state.firstPlayer]?.eliminated) return state;
  for (let step = 1; step <= state.seatCount; step += 1) {
    const index = (state.firstPlayer + step) % state.seatCount;
    if (state.seats[index]?.eliminated || index === state.ally) continue;
    if (index === state.firstPlayer) return state;
    return queueEvent(withFirstPlayer(state, index), { trigger: "firstPlayerTokenPassed", seat: index });
  }
  return state;
}

// SetStatUntil: the stat of each card that matches is set, and stays set until the phase or the round ends.
export function setStatUntil(state: ScenarioState, instruction: Extract<Instruction, { verb: "SetStatUntil" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const sourceId = focus.sourceId ?? "table";
  const picked = instruction.target === "picked" ? lastPickedCard(state) : null;
  const holders = instruction.holders ? pickCandidates(state, instruction.holders, focus.seat, [], focus.sourceId, ctx) : picked ? [picked] : [];
  return { ...state, modifiers: [...state.modifiers, ...holders.map((instanceId) => ({ instanceId, sourceId, stat: instruction.stat, amount: instruction.value, until: instruction.until, set: true }))] };
}

// All the progress on the current quest card is removed (141065:A:2); `of: "stage"` takes the main quest's stage even while a side quest is current.
export function removeAllQuestProgress(state: ScenarioState, steps: EngineStep[], of: "stage" | undefined): ScenarioState {
  const side = of === "stage" ? null : currentSideQuest(state);
  const stage = side ? state.cards[side] : state.questStage ? state.cards[state.questStage] : undefined;
  if (!stage || stage.progress <= 0) return state;
  steps.push({ kind: "progress", targetId: stage.id, amount: -stage.progress, cause: currentCause(steps, UNATTRIBUTED) });
  return updateCard(state, stage.id, { progress: 0 });
}

const newSteps = stepCursor();

// "After any amount of progress is placed on ~" (141061:A:2): every step that placed progress on a card that is still in play is
// announced once, when some card hears it. A location the progress explored has left play and hears nothing.
export function announceProgress(state: ScenarioState, steps: EngineStep[], ctx: ReduceContext): ScenarioState {
  const fresh = newSteps(steps);
  // A card whose own record hears `progressPlacedOnSelf` (Bottomless Chasm, 901606:A:1) hears every placement on it, the one that explores it too; only a game that deals one raises it.
  const heard = listens(state, ctx, "progressPlaced");
  const onSelf = listens(state, ctx, "progressPlacedOnSelf");
  if (fresh.length === 0 || (!heard && !onSelf)) return state;
  // The player who placed the progress (the step's `seat`, stamped by the effect that placed it) is told only to a card that asks for it (`eventSeat`, 19102:A:2); every other game announces it with no seat.
  const reads = gameReadsOnTrigger(state, ctx, "progressPlaced", '"eventSeat"');
  // The amount just placed ("X is the amount of progress just placed", 146020:A:3) is told only to a card that reads X: the Forced record hears it as its `x`.
  const amounts = gameReadsOnTrigger(state, ctx, "progressPlaced", '"x":true');
  let next = state;
  for (const step of fresh) {
    if (step.kind !== "progress" || step.amount <= 0) continue;
    const card = next.cards[step.targetId];
    if (card && onSelf) next = queueEvent(next, { trigger: "progressPlacedOnSelf", seat: null, cardId: step.targetId, amount: step.amount });
    if (heard && card && inPlay(card.zone)) next = queueEvent(next, { trigger: "progressPlaced", seat: reads ? (step.seat ?? null) : null, cardId: step.targetId, ...(amounts ? { amount: step.amount } : {}) });
  }
  return next;
}
