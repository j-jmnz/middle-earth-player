// Test helper for the Strange News in Bree line tests: a table at stage 1B of round 1 built from a layout on the records given, and the moments the lines happen at.
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { flagged, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { legalIntents, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { finish, idOf, opened, send, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

export const TOWN = "308023";

export type Made = ReturnType<typeof bree>;

/** The table: stage 1B (or the layout's), round 1 unless said, constants synced. */
export function bree(effects: readonly Effect[], layout: Layout = {}, extra: readonly string[] = [], round = 1) {
  const made = tableFromLayout("strange-news-in-bree", { stage: "308034", ...layout }, { round, effects, extra });
  return { ...made, state: opened(made).state };
}

/** A moment the engine announces (a Forced at the end of the round, a quest chosen as current), its choices answered by `pick`. */
export function announce(made: Made, state: ScenarioState, trigger: GameEvent["trigger"], code?: string, pick?: (state: ScenarioState) => string): Run {
  const steps: EngineStep[] = [];
  const event = { trigger, seat: state.firstPlayer, ...(code ? { cardId: idOf(state, code), subject: idOf(state, code) } : {}) } as GameEvent;
  return finish({ state: settle(fireForced({ ...state, window: null, mode: "stopped" }, event, made.ctx, steps), made.ctx, steps), steps }, made.ctx, pick);
}

export const card = (state: ScenarioState, code: string) => state.cards[idOf(state, code)]!;
export const has = (state: ScenarioState, code: string, flag: Parameters<typeof flagged>[2]) => flagged(state, idOf(state, code), flag);
export const threatOf = (state: ScenarioState, seat = 0) => state.seats[seat]?.threat;

/** The offered intent of the type about the card, sent; an intent nobody offers throws. */
export function act(made: Made, run: Run, type: PlayerIntent["type"], code: string): Run {
  const id = idOf(run.state, code);
  const intent = legalIntents(run.state, made.ctx).find((one) => one.type === type && Object.values(one).includes(id));
  return send(run, (intent ?? ({ type, locationId: id, cardId: id } as never)) as PlayerIntent, made.ctx);
}

export { EFFECTS };
