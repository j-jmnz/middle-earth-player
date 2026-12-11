// Rules: rr.guarded, rr.search, rr.immune (data/rules/entries.json); ledger lines 307022:A:1, 307022:B:2, 307022:B:3, 307023:A:2, alep.faq-307022.
// The Riddle-game contract and Hungry Creature: the Birthday-present is an attachment of the collection with a Guarded record, the tokens the Creature places on the contract, and the pick filters that find the hero
// and the attachment the Setup chose and the hand card whose printed cost matches the Threat the Creature noted.
import type { Instruction, PickSpec } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import { engageWith } from "../../quest/quest.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { guardedRule } from "../attachments/play.ts";
import { choose } from "../misc/collection.ts";
import { markPicked } from "../play/refs.ts";
import { queueEvent } from "../../windows/queue.ts";
import { topFrame } from "../../windows/windows.ts";

/** TakeGuardedFromCollection: the actor chooses an attachment with a Guarded record (one is taken without asking); it is set aside and picked for the instructions after it. */
export function takeGuardedFromCollection(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext): ScenarioState {
  const codes = [...ctx.cards.values()].filter((printed) => printed.type === "attachment" && guardedRule(ctx, printed.code) != null).map((printed) => printed.code).sort();
  const picked = choose(state, codes, instruction, focus);
  return picked.asked || !picked.chosen ? picked.state : markPicked(picked.state, picked.chosen);
}

/** EngagePickedSetAside: the last picked card, a set-aside enemy, is put into play engaged with the actor. */
export function engagePickedSetAside(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const id = lastPicked(state);
  return state.cards[id]?.zone === "setAside" ? engageWith(state, focus.seat, id, steps) : state;
}

/** RiddleToken: a progress or damage token on the last picked card; the third of its kind is announced about the card. */
export function riddleToken(state: ScenarioState, instruction: Extract<Instruction, { verb: "RiddleToken" }>, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  const card = state.cards[id];
  if (!card) return state;
  const field = instruction.kind === "progress" ? "progress" : "damage";
  const count = card[field] + 1;
  const placed = updateCard(state, id, { [field]: count });
  return count === 3 ? queueEvent(placed, { trigger: instruction.kind === "progress" ? "riddleProgressThird" : "riddleDamageThird", seat: focus.seat, cardId: id, subject: id }) : placed;
}

/** The Threat of the card the answered event dealt (a treachery or an X Threat counts 0, alep.faq-307022), or null when no event card is named. */
function notedThreat(state: ScenarioState, at: { other?: string | null | undefined }, ctx: ReduceContext): number | null {
  const data = topFrame(state)?.data;
  const otherId = at.other ?? (data?.kind === "effect" ? data.other : undefined);
  const other = otherId ? state.cards[otherId] : undefined;
  return other ? printedOf(ctx.cards, other.code).threat ?? 0 : null;
}

/** The filters `riddleRole` and `costOfOther`: false for a card the filter takes out. */
export function riddlePickMatches(state: ScenarioState, id: string, spec: PickSpec, at: { other?: string | null | undefined }, ctx: ReduceContext): boolean {
  if (spec.riddleRole && !flagged(state, id, spec.riddleRole === "thief" ? "theThief" : "theBirthdayPresent")) return false;
  if (!spec.costOfOther) return true;
  const card = state.cards[id];
  const threat = notedThreat(state, at, ctx);
  return card != null && threat != null && (printedOf(ctx.cards, card.code).cost ?? 0) === threat;
}
