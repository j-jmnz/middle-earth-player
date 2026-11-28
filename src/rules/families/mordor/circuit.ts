// Rules: vom.the-circuit, vom.race-keyword, vom.racing-x-tests-example (data/rules/entries.json); ledger lines 22064:A:1, 22064:A:2, 22065:A:1, 22065:A:2, 22075:A:1, 22075:B:1, 22080:B:2 (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Readings).
// The circuit of Challenge of the Wainriders. The six quest stages hold `circuitStage` (1 to 6); the stage The Challengers is at is the current quest (`questStage`), the other five lie in the quest deck with their progress and damage. The objectives hold
// `circuitSteps`, the stages each has gone through (a lap is 6, two laps end the game). Every call returns at once unless the table holds `circuit`, which only BuildCircuit sets, so no other game changes.
import type { Condition, Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { isPlayerType, printedOf, type PrintedCard } from "../../core/printed.ts";
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, inPlay, updateCard, updateCards } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import type { Scope } from "../../interpret/conditions.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Cause } from "../../core/cause.ts";
import { effectsOf } from "../../windows/listen.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;
type Stat = Parameters<typeof heldAmount>[2];

export const CHALLENGERS = "22065";
export const WAINRIDERS = "22064";
const LAP = 6;
const LAPS = 2;

const hold = (state: ScenarioState, id: string, stat: Stat, amount: number, until: "endOfGame" | "endOfRound" | "endOfPhase" = "endOfGame"): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: id, stat, amount, until }] });
const without = (state: ScenarioState, id: string, stats: readonly Stat[]): ScenarioState => ({ ...state, modifiers: state.modifiers.filter((modifier) => !(modifier.instanceId === id && stats.includes(modifier.stat))) });

/** Whether the table holds the circuit. */
export function circuitOn(state: ScenarioState): boolean {
  return state.modifiers.length > 0 && flagged(state, "table", "circuit");
}

const objectiveOf = (state: ScenarioState, code: string): CardInstance | undefined => Object.values(state.cards).find((card) => card.code === code && inPlay(card.zone));

/** The quest stages the objective with this code has gone through (0 with no such card). */
function stepsOf(state: ScenarioState, code: string): number {
  const card = objectiveOf(state, code);
  return card ? heldAmount(state, card.id, "circuitSteps") : 0;
}

const stageAt = (state: ScenarioState, steps: number): CardInstance | undefined => Object.values(state.cards).find((card) => heldAmount(state, card.id, "circuitStage") === (steps % LAP) + 1);

/** The quest points the Race line of a stage adds ("+4 quest points per player", 22075:B:1 to 22080:B:1), read from the stage's own record (its questPoints instruction), so the record is the one source. */
function racePoints(state: ScenarioState, stage: CardInstance, ctx: ReduceContext): number {
  let total = 0;
  for (const effect of effectsOf(ctx, stage.code)) {
    for (const instruction of effect.instructions) if (instruction.verb === "ModifyStat" && instruction.stat === "questPoints") total += resolveAmount(state, instruction.amount, frameScope(state, state.firstPlayer, stage.id), ctx);
  }
  return total;
}

/** The quest points of a circuit stage: the table's value for the current quest once its constants are read, else the printed ones with the Race bonus (the stages in the quest deck hold no constant, and a stage The Challengers just moved to holds it only after the next sync). */
function pointsOf(state: ScenarioState, stage: CardInstance, ctx: ReduceContext): number {
  const held = state.questStage === stage.id ? modifiedStat(state, stage, "questPoints", ctx.cards) : 0;
  return held > 0 ? held : (printedOf(ctx.cards, stage.code).questPoints ?? 0) + racePoints(state, stage, ctx);
}

/** The condition `circuit`: The Challengers is ahead of The Wainriders (it has gone through more stages), at the same stage, or the last racing test was passed or failed. Null for any other condition. */
export function circuitCondition(state: ScenarioState, condition: Condition, _scope: Scope): boolean | null {
  if (condition.kind !== "circuit") return null;
  if (!circuitOn(state)) return false;
  switch (condition.is) {
    case "ahead":
      return stepsOf(state, CHALLENGERS) > stepsOf(state, WAINRIDERS);
    case "sameStage":
      return stepsOf(state, CHALLENGERS) % LAP === stepsOf(state, WAINRIDERS) % LAP;
    case "racePassed":
      return flagged(state, "table", "racePassed");
    default:
      return flagged(state, "table", "raceFailed");
  }
}

/** The amount `stagingEnemyThreat`: the total Threat of each enemy in the staging area, as the table shows it (an enemy that adds no Threat there, a Champion considered engaged, still counts). Null for another amount. */
export function circuitAmount(state: ScenarioState, found: Exclude<Parameters<typeof resolveAmount>[1], number>, ctx: ReduceContext): number | null {
  if (!found.stagingEnemyThreat) return null;
  let total = 0;
  for (const id of state.staging) {
    const card = state.cards[id];
    if (card && printedOf(ctx.cards, card.code).type === "enemy") total += modifiedStat(state, card, "threat", ctx.cards);
  }
  return total;
}

/** What the table reads of the circuit: the stages each objective has gone through (a lap is 6, two end the game), the stage The Wainriders stand on with the damage on it and its quest points, the stage The Challengers stand on, and the current quest. Null while the table holds no circuit. */
export type CircuitView = { challengers: number; wainriders: number; laps: number; lap: number; wainridersStage: CardInstance | null; challengersStage: CardInstance | null; points: number; stageOf: (stage: CardInstance) => number };
export function circuitView(state: ScenarioState, ctx: ReduceContext): CircuitView | null {
  if (!circuitOn(state)) return null;
  const challengers = stepsOf(state, CHALLENGERS);
  const wainriders = stepsOf(state, WAINRIDERS);
  const wainridersStage = stageAt(state, wainriders) ?? null;
  return { challengers, wainriders, laps: LAPS, lap: LAP, wainridersStage, challengersStage: stageAt(state, challengers) ?? null, points: wainridersStage ? pointsOf(state, wainridersStage, ctx) : 0, stageOf: (stage) => heldAmount(state, stage.id, "circuitStage") };
}

/** BuildCircuit: each quest stage of the quest holds its place in the circuit and the table holds `circuit`. */
export function buildCircuit(state: ScenarioState): ScenarioState {
  let next = hold(state, "table", "circuit", 1);
  state.stages.forEach((stage, index) => {
    const card = Object.values(state.cards).find((candidate) => candidate.code === stage.code && (candidate.zone === "questStage" || candidate.zone === "questDeck"));
    if (card) next = hold(next, card.id, "circuitStage", index + 1);
  });
  return next;
}

/** The table as the Setup and some stages' play leave it (a scene's `circuit`): the circuit built, The Challengers and The Wainriders at the steps given (the objectives are in play already) and the stage The Challengers is at the current quest. */
export function withCircuit(state: ScenarioState, challengers: number, wainriders: number, damage = 0): ScenarioState {
  let next = buildCircuit(state);
  for (const [code, steps] of [[CHALLENGERS, challengers], [WAINRIDERS, wainriders]] as const) {
    const card = objectiveOf(next, code);
    if (card && steps > 0) next = hold(next, card.id, "circuitSteps", steps);
  }
  const marked = stageAt(next, wainriders);
  if (marked && damage > 0) next = updateCard(next, marked.id, { damage });
  const from = next.questStage ? next.cards[next.questStage] : undefined;
  const to = stageAt(next, challengers);
  return from && to && from.id !== to.id ? swapStage(next, from, to) : next;
}

/** PlaceCircuitObjectives: the set-aside objectives enter play in the staging area, at the first stage (0 steps each). */
export function placeCircuitObjectives(state: ScenarioState, instruction: Verb<"PlaceCircuitObjectives">): ScenarioState {
  return instruction.codes.reduce((next, code) => {
    const card = Object.values(next.cards).find((candidate) => candidate.code === code && candidate.zone === "setAside");
    return card ? updateCard(moveCard(next, card.id, { zone: "staging" }), card.id, { face: "up" }) : next;
  }, state);
}

/** The Wainriders' stage: the stage card at the circuit place The Wainriders has reached. */
function wainridersStage(state: ScenarioState): CardInstance | undefined {
  return stageAt(state, stepsOf(state, WAINRIDERS));
}

/** PlaceWainridersDamage: damage goes on The Wainriders' stage; the objective advances in the settle sweep. */
export function placeWainridersDamage(state: ScenarioState, instruction: Verb<"PlaceWainridersDamage">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stage = circuitOn(state) ? wainridersStage(state) : undefined;
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (!stage || amount <= 0) return state;
  steps.push({ kind: "damage", targetId: stage.id, amount, cause: currentCause(steps, UNATTRIBUTED) });
  return updateCard(state, stage.id, { damage: stage.damage + amount });
}

/** RemoveWainridersDamage: damage comes off The Wainriders' stage, never below 0. */
export function removeWainridersDamage(state: ScenarioState, instruction: Verb<"RemoveWainridersDamage">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const stage = circuitOn(state) ? wainridersStage(state) : undefined;
  const amount = Math.min(stage?.damage ?? 0, resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx));
  return stage && amount > 0 ? updateCard(state, stage.id, { damage: stage.damage - amount }) : state;
}

/** UndefeatRaceStage: the current race stage loses its progress and stays the current quest (22080:B:2). */
export function undefeatRaceStage(state: ScenarioState): ScenarioState {
  const stage = circuitOn(state) && state.questStage ? state.cards[state.questStage] : undefined;
  return stage && heldAmount(state, stage.id, "circuitStage") > 0 ? without(updateCard(state, stage.id, { progress: 0 }), stage.id, ["raceDefeating"]) : state;
}

/** Puts the stage The Challengers moves to in the current quest's place, face B up, and the current stage into the quest deck, each keeping its progress and damage (a stage that goes through moveCard would lose them as it enters play). */
function swapStage(state: ScenarioState, from: CardInstance, to: CardInstance): ScenarioState {
  const swapped = { ...state, questStage: to.id, questDeck: [...state.questDeck.filter((id) => id !== to.id), from.id] };
  return updateCards(swapped, [[from.id, { zone: "questDeck" }], [to.id, { zone: "questStage", face: "B" }]]);
}

/** FinishRaceStage: the table hears that the stage's Forced effect is done, so The Challengers' own Forced effect advances it. */
export function finishRaceStage(state: ScenarioState): ScenarioState {
  return circuitOn(state) ? queueEvent(state, { trigger: "raceStageDone", seat: null }) : state;
}

/** AdvanceChallengers: the current race stage is done (The Challengers' Forced effect, after the stage's racing test and what a failed test does). The Challengers goes through the stage: the second lap's end wins the game; otherwise it moves to the next stage and, when the test was passed, the excess progress goes there. A stage with less progress than quest points (22080:B:2 undefeated it) does nothing. */
export function advanceChallengers(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const stage = circuitOn(state) && state.questStage ? state.cards[state.questStage] : undefined;
  const challengers = objectiveOf(state, CHALLENGERS);
  if (!stage || !challengers || heldAmount(state, stage.id, "circuitStage") === 0) return state;
  const excess = stage.progress - pointsOf(state, stage, ctx);
  if (excess < 0) return state;
  const done = stepsOf(state, CHALLENGERS) + 1;
  let next = hold(hold(hold(without(state, stage.id, ["raceDefeating"]), challengers.id, "circuitSteps", 1), "table", "circuitDoneRound", 1, "endOfRound"), stage.id, "raceDefeated", 1, "endOfRound");
  // "The Challengers completes two circuits before The Wainriders": the game is won as the second circuit's stage 6 is defeated.
  if (done >= LAPS * LAP) return flagged(next, challengers.id, "circuitEnds") ? { ...next, stageCleared: true } : next;
  const target = stageAt(next, done);
  if (!target) return next;
  next = swapStage(next, stage, target);
  // "If the players pass the test, excess progress is placed on the next stage"; a failed test drops it.
  if (excess > 0 && flagged(next, "table", "racePassed")) {
    const cause: Cause = currentCause(steps, UNATTRIBUTED);
    steps.push({ kind: "progress", targetId: target.id, amount: excess, cause });
    next = updateCard(next, target.id, { progress: target.progress + excess });
  }
  return next;
}

/** The settle sweep of the circuit: The Wainriders advance while the damage on their stage is at least its quest points (the excess goes on the next stage, and the second circuit loses the game); a race stage that is the current quest and full, in the quest phase, queues
 * `raceStageDefeated` once; the progress of a stage defeated this round is removed once the quest phase is over. Nothing changes while an effect resolves. */
export function circuitSweep(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!circuitOn(state) || state.stack.length > 0 || state.lost || state.stageCleared || state.failure) return state;
  let next = state;
  const wainriders = objectiveOf(next, WAINRIDERS);
  // "If The Wainriders completes two circuits before The Challengers, the players lose" is The Challengers' line (22065:A:2): the loss waits for its flag.
  const challengers = objectiveOf(next, CHALLENGERS);
  const ends = challengers != null && flagged(next, challengers.id, "circuitEnds");
  for (let hop = 0; wainriders && flagged(next, wainriders.id, "wainridersAdvance") && hop < LAPS * LAP; hop += 1) {
    const steps = stepsOf(next, WAINRIDERS);
    const stage = stageAt(next, steps);
    const ahead = stageAt(next, steps + 1);
    if (!stage || !ahead || stage.damage < pointsOf(next, stage, ctx)) break;
    next = hold(updateCards(next, [[stage.id, { damage: 0 }], [ahead.id, { damage: ahead.damage + stage.damage - pointsOf(next, stage, ctx) }]]), wainriders.id, "circuitSteps", 1);
    if (steps + 1 >= LAPS * LAP && ends) return { ...next, lost: true, lossReason: "The Wainriders completed the circuit twice" };
  }
  const current = next.questStage ? next.cards[next.questStage] : undefined;
  if (current && next.phase === "Quest" && heldAmount(next, current.id, "circuitStage") > 0 && flagged(next, current.id, "race") && !flagged(next, current.id, "raceDefeating") && current.progress >= pointsOf(next, current, ctx)) {
    next = queueEvent(hold(next, current.id, "raceDefeating", 1), { trigger: "raceStageDefeated", seat: null, cardId: current.id, subject: current.id });
  }
  if (next.phase !== "Quest") {
    const spent = Object.values(next.cards).filter((card) => card.progress > 0 && flagged(next, card.id, "raceDefeated"));
    if (spent.length > 0) next = updateCards(next, spent.map((card) => [card.id, { progress: 0 }] as const));
  }
  return next;
}

/** The Race keyword's bar (22075:B:1; vom.race-keyword): progress a player card's effect would place on a circuit stage is not placed. The cause is the effect that is running (putOnStage reads it with `currentCause`); its printed line starts with its card's code. The quest resolution runs no effect, so its progress is placed. */
export function playerCardBarred(state: ScenarioState, stageId: string, cause: Cause, cards: ReadonlyMap<string, PrintedCard>): boolean {
  if (!circuitOn(state) || !("line" in cause) || heldAmount(state, stageId, "circuitStage") === 0 || !flagged(state, stageId, "race")) return false;
  const printed = cards.get(cause.line.split(":")[0] ?? "");
  return printed != null && isPlayerType(printed);
}

