import { expect } from "vitest";

import type { Effect, Instruction } from "../../../src/catalog/boundary.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import { spawn } from "../../../src/rules/core/zones.ts";
import { pileOf } from "../../../src/rules/core/piles.ts";
import { updateCard, type ScenarioState } from "../../../src/rules/core/state.ts";
import { settle } from "../../../src/rules/engine/machine.ts";
import type { EngineStep } from "../../../src/rules/core/intents.ts";
import { pushEffectFrame } from "../../../src/rules/interpret/effect-frames.ts";
import { legalIntents, reduce, type PlayerIntent, type ReduceContext } from "../../../src/rules/engine/reduce.ts";
import { createBreeLandersDeck, dealBreeLanders } from "../../../src/rules/families/fellsummer/fangs/deal.ts";
import { WOLFSBANE_JACK } from "../../../src/rules/families/fellsummer/fangs/seat.ts";
import { withoutLine } from "../../harness/card-spec.ts";
import { tableFromLayout, type Layout } from "../../harness/layout.ts";
import { finish, opened, opening, PASSING, run, send, type ScenePhase } from "../../harness/scene-kit.ts";

// Test helper. A table of Fangs in the Dark with the Bree-landers player, which a card-spec row's layout cannot deal: its deck made as the Setup makes it, and the cards a test names put into play from it (by the same verb a game uses).

export const JACK = WOLFSBANE_JACK;
export const BREE_DECK = ["309053", "309054", "309055", "309056", "309057", "309058"];

export type BreeOptions = { effects?: readonly Effect[]; play?: readonly string[]; phase?: ScenePhase };
export type Game = { state: ScenarioState; ctx: ReduceContext };

export function ids(state: ScenarioState, code: string): string[] {
  return Object.values(state.cards).filter((card) => card.code === code).map((card) => card.id);
}
export const id = (state: ScenarioState, code: string): string => ids(state, code)[0]!;
export const card = (state: ScenarioState, code: string) => state.cards[id(state, code)]!;
export const jack = (state: ScenarioState) => state.cards[state.seats[state.ally!]!.heroes[0]!]!;

/** The deck with these cards on top, in this order. */
export function onTop(state: ScenarioState, codes: readonly string[]): ScenarioState {
  const top = codes.map((code) => id(state, code));
  return { ...state, piles: { ...state.piles, breeLandersDeck: [...top, ...pileOf(state, "breeLandersDeck").filter((entry) => !top.includes(entry))] } };
}

export function bree(layout: Layout = {}, options: BreeOptions = {}): Game {
  // The Bree-landers' seat is the last (seat 1 solo, seat 2 two-handed): the layout knows no third seat, so what engages it is put there after the deal.
  const bree = layout.seats ?? 1;
  const theirs = (layout.engaged ?? []).filter((item) => typeof item === "object" && "seat" in item && item.seat === bree);
  const made = tableFromLayout("fangs-in-the-dark", { ...layout, engaged: (layout.engaged ?? []).filter((item) => !theirs.includes(item)), setAside: ["309051", JACK, ...BREE_DECK, ...(layout.setAside ?? [])] }, { extra: BREE_DECK, ...(options.effects ? { effects: options.effects } : {}) });
  let state: ScenarioState = { ...createBreeLandersDeck(dealBreeLanders(made.state), made.ctx), window: null };
  const ctx = made.ctx;
  for (const item of theirs) state = spawn(state, typeof item === "string" ? item : item.code, { zone: "engaged", seat: state.ally! }).state;
  state = opened({ state, ctx }).state;
  for (const code of options.play ?? []) state = finish(opened({ state, ctx }, run({ ctx }, onTop(state, [code]), { verb: "FangsRevealBree", look: 1 })), ctx).state;
  return { state: options.phase ? { ...state, ...opening(options.phase) } : state, ctx };
}

export function doIt(game: Game, instruction: Instruction, seat = 0, sourceId: string | null = null): Game {
  return { ...game, state: run(game, game.state, instruction, { seat, sourceId }) };
}

/** The instructions run as a card's effect, the state settled: what they open (an attack, a choice) stays open. */
export function effect(game: Game, instructions: Instruction[], sourceId: string | null = null, actor = 0): Game {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame(game.state, { frame: "forced", sourceId, actor, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps);
  return { ...game, state: settle(pushed, game.ctx, steps) };
}

export function give(game: Game, code: string, changes: Parameters<typeof updateCard>[2]): Game {
  return { ...game, state: updateCard(game.state, id(game.state, code), changes) };
}

/** A printed card with other numbers, for a table that must survive (or finish) what it plays. */
export function printed(game: Game, code: string, changes: object): Game {
  const cards = new Map(game.ctx.cards);
  cards.set(code, { ...cards.get(code)!, ...changes });
  return { ...game, ctx: { ...game.ctx, cards } };
}

export function act(game: Game, intent: PlayerIntent): Game {
  return { ...game, state: send(opened(game, game.state), intent, game.ctx).state };
}

export const legal = (game: Game) => legalIntents(game.state, game.ctx);

export function refusal(game: Game, intent: PlayerIntent): string | null {
  const result = reduce(game.state, intent, game.ctx);
  return result.ok ? null : result.reason;
}

/** Windows are passed, choices take `choose` (the first option by default), an undefended attack goes to the first hero of the player attacked, until `stop`. */
export function go(game: Game, stop: (state: ScenarioState) => boolean, choose?: (state: ScenarioState) => string | undefined): Game {
  let state = game.state;
  for (let guard = 0; guard < 200 && !stop(state) && !state.lost && !state.stageCleared; guard += 1) {
    const window = state.window;
    let intent: PlayerIntent | undefined;
    if (window?.kind === "choose") intent = { type: "Choose", optionId: choose?.(state) ?? window.options[0]! };
    else if (window?.kind === "chooseEnemy") intent = { type: "ChooseEnemy", enemyId: window.options[0]! };
    else if (window?.kind === "defense") intent = { type: "Undefended", heroId: state.seats[window.seat]!.heroes[0]! };
    else if (window?.kind === "look") intent = { type: "Pass" };
    else intent = PASSING.map((type) => legalIntents(state, game.ctx).find((offered) => offered.type === type)).find((found) => found != null) as PlayerIntent | undefined;
    if (!intent) break;
    const result = reduce(state, intent, game.ctx);
    if (!result.ok) throw new Error(`${JSON.stringify(intent)}: ${result.reason}`);
    state = result.state;
  }
  return { ...game, state };
}

/** What `scene` reads is `expected` with the records, and is not (or the play fails) with the records of `line` removed. */
export function holds<T>(line: string, expected: T, scene: (effects: readonly Effect[]) => T): void {
  expect(scene(EFFECTS)).toEqual(expected);
  let without: unknown;
  try {
    without = scene(withoutLine(EFFECTS, line));
  } catch {
    return;
  }
  expect(without).not.toEqual(expected);
}

/** What `scene` reads is `expected` with the records: for a further case of a line that `holds` proves in cards, quest or encounter.test.ts, so the scene is not played again without them. */
export function shows<T>(expected: T, scene: (effects: readonly Effect[]) => T): void {
  expect(scene(EFFECTS)).toEqual(expected);
}
