// Rules: alep.the-hobbit-boons-area (data/rules/entries.json); ledger line 503057:A:1. Smaug the Wealthy asks a player to name a card type and discards the top card of their deck: the named type is kept in the running effect
// (`named`), read by the condition `typeMatched`.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { patchTop } from "../../../windows/windows.ts";
import { discardTopCard } from "../../deck/one-at-a-time.ts";
import { effectData } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";

const NAMED = "hobbit:type:";
const MATCHED = "hobbit:matched";
export const CARD_TYPES = ["hero", "ally", "attachment", "event", "treasure", "side-quest", "contract"] as const;

const withNamed = (state: ScenarioState, keep: (entry: string) => boolean, add: readonly string[]): ScenarioState => {
  const data = effectData(state);
  return data ? patchTop(state, { data: { ...data, named: [...(data.named ?? []).filter(keep), ...add] } }) : state;
};

/** NameCardType (503057:A:1): the acting player names a card type; the effect keeps it. */
export function nameCardType(state: ScenarioState, instruction: InstructionOf<"NameCardType">, focus: Focus, steps: EngineStep[]): ScenarioState {
  if (focus.chosen == null || !(CARD_TYPES as readonly string[]).includes(focus.chosen)) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, CARD_TYPES);
  return withNamed(state, (entry) => !entry.startsWith(NAMED) && entry !== MATCHED, [`${NAMED}${focus.chosen}`]);
}

/** DiscardTopMatching: the acting player discards the top card of their deck; the effect notes whether it has the type named. */
export function discardTopMatching(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const named = (effectData(state)?.named ?? []).findLast((entry) => entry.startsWith(NAMED))?.slice(NAMED.length);
  const top = discardTopCard(state, focus.seat);
  const matched = top.id != null && named != null && printedOf(ctx.cards, top.state.cards[top.id]?.code ?? "").type === named;
  return withNamed(top.state, (entry) => entry !== MATCHED, matched ? [MATCHED] : []);
}

/** Whether the card the last DiscardTopMatching discarded had the type named. */
export const typeMatched = (state: ScenarioState): boolean => (effectData(state)?.named ?? []).includes(MATCHED);

const FIRST_MERRY = "hobbit:firstMerry";

/** NoteMerrymaking (503055:A:1): the effect notes whether this is the first time Merrymaking Elves is revealed in this phase of this round, and the game keeps the phase it was revealed in. */
export function noteMerrymaking(state: ScenarioState): ScenarioState {
  const key = `${state.round}:${state.phase}`;
  const held = state.hobbit ?? { riddled: [], poison: {}, barrels: {} };
  const next: ScenarioState = { ...state, hobbit: { ...held, merry: key } };
  return withNamed(next, (entry) => entry !== FIRST_MERRY, held.merry === key ? [] : [FIRST_MERRY]);
}

/** Whether the last NoteMerrymaking found it the first time this phase. */
export const firstMerry = (state: ScenarioState): boolean => (effectData(state)?.named ?? []).includes(FIRST_MERRY);
