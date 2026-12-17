import type { Effect, Instruction } from "../../../src/catalog/boundary.ts";
import type { PrintedCard } from "../../../src/rules/core/printed.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import { startScenario, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../../src/rules/engine/reduce.ts";
import { moveToStage } from "../../../src/rules/families/alep-standalone/siege/move.ts";
import { pushEffectFrame } from "../../../src/rules/interpret/effect-frames.ts";
import { queueEvent } from "../../../src/rules/windows/queue.ts";
import { fireForced } from "../../../src/rules/windows/triggers.ts";
import type { GameEvent } from "../../../src/rules/core/state.ts";
import type { EngineStep } from "../../../src/rules/core/intents.ts";

import { allyCard, drive, finish, resolveRecords, idOf, legalIntents, revealFromTop, send, start, type Run } from "../../harness/scene-kit.ts";
import { ereborStart, ereborWorld } from "./game.ts";

// Test helper. The tables the line tests of The Siege of Erebor (src/campaign/scenarios/the-siege-of-erebor/lines-*.test.ts) share: the game after the first Keep (stages built, the player at Erebor, the westmost stage), a card's
// records resolved on it, a reveal, an event announced, and a quest played to its Responses. Stages from the west: 0 Erebor, 1 Dale, 2 The Riverlands, 3 The Eastern Defenses.
export type Table = { ctx: ReduceContext; state: ScenarioState };

let world: Awaited<ReturnType<typeof ereborWorld>> | null = null;
const worldOf = async () => {
  if (world) return world;
  world = await ereborWorld("strong");
  // Allies of printed cost 1 and 3 for the lines that discard or pay with an ally.
  (world.ctx.cards as Map<string, PrintedCard>).set("ally1", allyCard("ally1", 1));
  (world.ctx.cards as Map<string, PrintedCard>).set("ally3", allyCard("ally3", 3));
  return world;
};
const keptCache = new Map<number, ScenarioState>();

/** The game after the Setup and the first Keep of each of `seatCount` players, played on the records `effects` (a Setup line is checked on it: the records of the line gone, the Setup differs). */
export async function fresh(effects: readonly Effect[] = EFFECTS, seatCount: 1 | 2 = 1): Promise<Table> {
  const { ctx } = await worldOf();
  const made: ReduceContext = { ...ctx, effects };
  let run: Run = start(startScenario(ereborStart(seatCount, 1, "Normal"), made));
  for (let seat = 0; seat < seatCount; seat += 1) run = send(run, { type: "Keep" }, made);
  return { ctx: made, state: run.state };
}

/** The game of every record after the Setup, run on the records `effects` from there on: the line under test is checked in play, its records gone in the second run. */
export async function table(effects: readonly Effect[] = EFFECTS, seatCount: 1 | 2 = 1): Promise<Table> {
  const { ctx } = await worldOf();
  let state = keptCache.get(seatCount);
  if (!state) {
    state = (await fresh(EFFECTS, seatCount)).state;
    keptCache.set(seatCount, state);
  }
  return { ctx: { ...ctx, effects }, state };
}

/** The instructions resolve as an effect frame of the card (the table unviewed, the round stopped), then the table settles. */
export function play(t: Table, state: ScenarioState, sourceId: string, instructions: Instruction[], pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "whenRevealed", sourceId, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps);
  return finish({ state: settle(pushed, t.ctx, steps), steps }, t.ctx, pick).state;
}

/** The card is revealed from the top of the encounter deck by the first player and its effects resolve; the choices take the option `pick` names (the first by default). */
export function reveal(t: Table, state: ScenarioState, code: string, pick?: (state: ScenarioState) => string): { state: ScenarioState; id: string } {
  const steps: EngineStep[] = [];
  const made = revealFromTop(state, t.ctx, code, steps);
  return { state: finish({ state: made.state, steps }, t.ctx, pick).state, id: made.id };
}

/** The engine tells the event to the records that hear it (Forced effects first), and the choices are answered. */
export function announce(t: Table, state: ScenarioState, event: Partial<GameEvent> & Pick<GameEvent, "trigger">, pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: settle(fireForced({ ...state, window: null, mode: "stopped" }, { seat: 0, ...event } as GameEvent, t.ctx, steps), t.ctx, steps), steps }, t.ctx, pick).state;
}

/** A card of the code put into the staging area of the stage (a stage index from the west), or engaged with a seat when `seat` is given. */
export function put(state: ScenarioState, code: string, stage: number, options: { seat?: number; damage?: number } = {}): { state: ScenarioState; id: string } {
  const spawned = spawn(state, code, { zone: "encounterDeck" }, "up");
  const placed = options.seat != null ? spawn(state, code, { zone: "engaged", seat: options.seat }, "up") : { state: moveToStage(spawned.state, spawned.id, stage), id: spawned.id };
  const next = options.damage ? { ...placed.state, cards: { ...placed.state.cards, [placed.id]: { ...placed.state.cards[placed.id]!, damage: options.damage } } } : placed.state;
  return { state: { ...next, pendingEvents: state.pendingEvents }, id: placed.id };
}

/** The state with `change` applied to the card. */
export function patch(state: ScenarioState, id: string, change: Partial<ScenarioState["cards"][string]>): ScenarioState {
  return { ...state, cards: { ...state.cards, [id]: { ...state.cards[id]!, ...change } } };
}

export const dmg = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
export const zoneOf = (state: ScenarioState, id: string): string | undefined => state.cards[id]?.zone;
/** The index from the west of the stage whose staging area holds the card, or -1. */
export const stageOf = (state: ScenarioState, id: string): number => (state.siege?.stages ?? []).findIndex((stage) => stage.staging.includes(id));
export const stagingCodes = (state: ScenarioState, index: number): string[] => (state.siege?.stages[index]?.staging ?? []).map((id) => state.cards[id]?.code ?? "");
/** The ids of the Trigger intents the table offers, by effect id. */
export const triggers = (t: Table, state: ScenarioState): string[] => legalIntents(state, t.ctx).filter((intent) => intent.type === "Trigger").map((intent) => (intent as { effectId: string }).effectId);
export const trigger = (t: Table, state: ScenarioState, effectId: string): PlayerIntent | undefined => legalIntents(state, t.ctx).find((intent) => intent.type === "Trigger" && (intent as { effectId: string }).effectId === effectId) as PlayerIntent | undefined;
export const settled = (t: Table, state: ScenarioState): ScenarioState => settle({ ...state, window: null, mode: "stopped" }, t.ctx, []);

/**
 * The player(s) choose the stage of `code` at the start of the round and quest with every hero (the second seat with `second`, at the stage of that code, or not at all with null): the run stands at the first Response window after the quest, or where the quest ended.
 */
export function quest(t: Table, code: string, second?: { code: string; commit: boolean }): Run {
  const chosen = send({ state: t.state, steps: [] }, { type: "Choose", optionId: idOf(t.state, code) }, t.ctx);
  const picked = second ? send(chosen, { type: "Choose", optionId: idOf(t.state, second.code) }, t.ctx) : chosen;
  const atCommit = drive(t, picked, (state) => state.phase === "Quest" && state.mode === "questCommit");
  let run: Run = send(atCommit, { type: "Commit", cardIds: atCommit.state.seats[0]?.heroes ?? [] } as PlayerIntent, t.ctx);
  if (second) run = second.commit ? send(run, { type: "Commit", cardIds: atCommit.state.seats[1]?.heroes ?? [] } as PlayerIntent, t.ctx) : send(run, { type: "Pass" }, t.ctx);
  return drive(t, run, (state) => state.phase !== "Quest" || state.window?.kind === "response");
}

/** The card enters the staging area of the stage (it hears the entry, as a card put there by an effect does) and the table settles, so a Response to the entry is offered. */
export function enter(t: Table, state: ScenarioState, code: string, stage: number, pick?: (state: ScenarioState) => string): { state: ScenarioState; id: string } {
  const spawned = spawn({ ...state, window: null }, code, { zone: "encounterDeck" }, "up");
  return { state: finish({ state: settled(t, moveToStage(spawned.state, spawned.id, stage)), steps: [] }, t.ctx, pick).state, id: spawned.id };
}

/** A card of the code in a player's play area (allies, attachments) or hand. */
export function give(state: ScenarioState, code: string, zone: "play" | "hand" | "heroes" | "discard", seat = 0): { state: ScenarioState; id: string } {
  return spawn(state, code, { zone, seat }, "up");
}

/** The answer to a choice: the first of `wanted` the window offers (an option id, or the id of the card with the code), else the first option. */
export const pickOf = (...wanted: string[]) => (state: ScenarioState): string => {
  if (state.window?.kind !== "choose") return "";
  const byCode = (code: string) => state.window?.kind === "choose" ? state.window.options.find((option) => state.cards[option]?.code === code) : undefined;
  for (const item of wanted) {
    if (state.window.options.includes(item)) return item;
    const named = byCode(item);
    if (named) return named;
  }
  return state.window.options[0] ?? "";
};
/** The options of the open choice. */
export const options = (state: ScenarioState): readonly string[] => (state.window?.kind === "choose" ? state.window.options : []);

/** The engine tells the event to its Forced effects and offers its Responses: the table settles with the event queued (the Responses are then the Triggers of the open window). */
export function event(t: Table, state: ScenarioState, found: Partial<GameEvent> & Pick<GameEvent, "trigger">): ScenarioState {
  return settled(t, queueEvent({ ...state, window: null }, { seat: 0, ...found } as GameEvent));
}

/** The seats are at the stages: `at[seat]` is the stage index from the west. */
export const seatsAt = (state: ScenarioState, ...at: readonly [number, number]): ScenarioState => ({ ...state, siege: { ...state.siege!, at } });

/** A Shadow card dealt to the enemy that attacks the first seat: the enemy engaged, the first hero its defender, the card's Shadow records resolved (the choices answered by `pick`). */
export function shadow(t: Table, state: ScenarioState, code: string, enemyCode: string, pick?: (state: ScenarioState) => string): { state: ScenarioState; enemy: string; card: string; hero: string } {
  const enemy = spawn(state, enemyCode, { zone: "engaged", seat: 0 }, "up");
  const card = spawn(enemy.state, code, { zone: "shadow", enemyId: enemy.id }, "down");
  const hero = card.state.seats[0]!.heroes[0]!;
  const attacking = { ...card.state, pendingAttack: { enemyId: enemy.id, seat: 0, defenderId: hero } };
  const run = resolveRecords(attacking, t.ctx, code, "shadow", card.id, pick);
  return { state: run.state, enemy: enemy.id, card: card.id, hero };
}
