// Rules: alep.caves-movement, alep.caves-adjacent-connected, rr.move (data/rules/entries.json); ledger lines 304142:B:2, 304143:B:2, 304114:A:2, 304138:A:2 and the twelve caves' Forced lines. A player's move is a change of their token to another cave: the player
// chooses the destination among the caves `to` allows (connected to the cave they are at, adjacent to it, or up to 2 grid steps away). It sets `movedThisRound` on the seat until the end of the round and announces `playerMoved` (heard by Lurking Ghûl) and
// `movedToCave` (heard by the cave reached). A move to the cave a token is on is no move; Helm's Horn bars every move (`playerTokensCannotMove`). The Setup placing the tokens, a swap of two caves and a move of Helm's token are no moves and announce nothing.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { flagged, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { caveOfSeat, connectedTo, neighbors, within } from "./map.ts";

/** The caves the seat may move to, by the kind of move: nothing while the Horn bars moves or the seat has no token. */
export function destinations(state: ScenarioState, seat: number, to: InstructionOf<"MovePlayerToken">["to"], ctx: ReduceContext): string[] {
  const caves = state.caves;
  const here = caveOfSeat(state, seat);
  if (!caves || here == null || flagged(state, "table", "playerTokensCannotMove")) return [];
  if (to === "connected") return connectedTo(state, ctx.cards, here);
  return to === "adjacent" ? neighbors(caves, here) : within(caves, here, 2);
}

/** The seat's token moves to the cave: a step for the log, the round's mark, then the events. */
export function moveToken(state: ScenarioState, seat: number, to: string, steps: EngineStep[]): ScenarioState {
  const caves = state.caves;
  if (!caves) return state;
  steps.push({ kind: "caveMove", seat, from: caves.at[seat] ?? "", to, cause: currentCause(steps, ruleCause("alep.caves-movement")) });
  const at = caves.at.map((id, index) => (index === seat ? to : id));
  const marked: ScenarioState = { ...state, caves: { ...caves, at }, modifiers: [...state.modifiers, { instanceId: `seat:${seat}`, sourceId: "table", stat: "movedThisRound", amount: 1, until: "endOfRound" }] };
  return queueEvent(queueEvent(marked, { trigger: "playerMoved", seat, subject: to }), { trigger: "movedToCave", seat, subject: to });
}

/** MovePlayerToken: the actor chooses the cave to move to (none is asked when only one is allowed) and the token moves there. */
export function movePlayerToken(state: ScenarioState, instruction: InstructionOf<"MovePlayerToken">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = destinations(state, focus.seat, instruction.to, ctx);
  if (options.length === 0) return state;
  const pick = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!pick) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("alep.caves-movement")) }, options);
  return moveToken(state, focus.seat, pick, steps);
}
