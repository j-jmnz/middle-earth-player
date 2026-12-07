// Rules: rr.damage, rr.cancel (data/rules/entries.json); ledger lines of The Battle for the Beacon (data/printed/oaths-of-the-rohirrim.json).
// The shared pieces of this scenario's lines tests (lines.test.ts, rounds.test.ts): the codes, a table from a layout, what a card holds and the first window of the quest phase.
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { idOf, legalIntents, opened, send, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";

export const ID = "the-battle-for-the-beacon";
export const BEACON = "300059";
export const QUEST = "300070";
export const HOST = "300060";
export const STAGE_2 = "300089";
export const STAGE_1 = "300088";
export const STAGE_3 = "300090";
export const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) => tableFromLayout(ID, layout, { effects, extra });
export const damageOf = (state: ScenarioState, code = BEACON): number => state.cards[idOf(state, code)]?.damage ?? 0;
export const progressOf = (state: ScenarioState, code = QUEST): number => state.cards[idOf(state, code)]?.progress ?? 0;
export const faceOf = (state: ScenarioState, code = QUEST): string | undefined => state.cards[idOf(state, code)]?.face;
export const players = (state: ScenarioState, count: 3): ScenarioState => ({ ...state, seatCount: count as never, seats: [...state.seats, state.seats[1]!] as never });
export const trigger = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1], effectId: string) => legalIntents(state, ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);


// The player at the first window of the quest phase of a table that begins in the planning phase: the first player is asked which quest is the current one.
export function atQuestChoice(made: ReturnType<typeof table>): Run {
  let current = opened(made);
  for (let guard = 0; guard < 8 && current.state.window?.kind !== "choose"; guard += 1) {
    const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass");
    if (!pass) break;
    current = send(current, pass as PlayerIntent, made.ctx);
  }
  return current;
}

