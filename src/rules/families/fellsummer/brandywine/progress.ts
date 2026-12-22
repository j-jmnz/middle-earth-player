// Rules: rr.active-location (data/rules/entries.json); ledger lines 310102:A:2, 310103:A:1, 310104:A:2.
// Sandbank takes progress before the active location, and Enraged Swans' shadow charges the damage dealt to the attacking enemy to a Raft.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import { destroyCard } from "../../../core/destroy.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { flagged, type ScenarioState, updateCard } from "../../../core/state.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { placeProgress } from "../../../interpret/effect-verbs.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { restricted } from "../../../interpret/restrictions.ts";
import { placeQuestProgress, questPointsOf } from "../../../quest/quest.ts";
import { afterProgress } from "../../../quest/stage-reveal.ts";
import { askTarget } from "../../../windows/choices.ts";
import { topFrame } from "../../../windows/windows.ts";
import { queueFront } from "../../eorl/isen/queue.ts";
import { notePlaced, progressRoom } from "../../south/locations.ts";
import { raftOf, removeRaftTokens } from "./raft.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The Sandbanks in the staging area that can take progress now, the fuller first. */
function banksOf(state: ScenarioState, cards: Cards): string[] {
  return state.staging
    .filter((id) => flagged(state, id, "brandywineProgressFirst") && progressRoom(state, id, cards) > 0)
    .sort((left, right) => (state.cards[right]?.progress ?? 0) - (state.cards[left]?.progress ?? 0));
}

/** Whether the order of two Sandbanks changes what the table holds: the progress does not fill both, and they differ in the progress or the attachments on them. */
function orderMatters(state: ScenarioState, banks: readonly string[], amount: number, cards: Cards): boolean {
  if (banks.length < 2 || amount >= banks.reduce((sum, id) => sum + progressRoom(state, id, cards), 0)) return false;
  const holds = (id: string): string => `${state.cards[id]?.progress ?? 0}:${(state.cards[id]?.attachments ?? []).map((other) => state.cards[other]?.code ?? "").sort().join()}`;
  return new Set(banks.map(holds)).size > 1;
}

/** Up to `amount` progress on one Sandbank; a full one is explored. Returns how much it took. */
function placeOnBank(state: ScenarioState, id: string, amount: number, cards: Cards, steps: EngineStep[]): { state: ScenarioState; placed: number } {
  const bank = state.cards[id];
  const placed = bank ? Math.min(amount, progressRoom(state, id, cards)) : 0;
  if (!bank || placed <= 0) return { state, placed: 0 };
  let next = notePlaced(updateCard(state, id, { progress: bank.progress + placed }), id, placed, cards);
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause("rr.step-3-4") });
  const points = questPointsOf(next, bank, cards);
  if (points != null && bank.progress + placed >= points) next = destroyCard(next, id, cards, steps, true);
  return { state: next, placed };
}

/** Progress headed for an active location goes on each Sandbank in the staging area first. Returns the progress left. Where the order of two copies matters the first player chooses (BrandywineSandbank, queued here): nothing is left for the caller, and the verb places the rest on `rest`. */
export function sandbankFirst(state: ScenarioState, amount: number, cards: Cards, steps: EngineStep[], rest: "quest" | "location" = "quest"): { state: ScenarioState; remaining: number } {
  let next = state;
  let remaining = amount;
  if (!state.activeLocation || state.modifiers.length === 0) return { state, remaining };
  const banks = banksOf(state, cards);
  if (orderMatters(state, banks, amount, cards)) {
    const inEffect = topFrame(state)?.data?.kind === "effect";
    const ask: Instruction = { verb: "BrandywineSandbank", amount, rest: rest === "location" ? "location" : inEffect ? "quest" : "questing" };
    const asked = inEffect
      ? queueFront(state, state.firstPlayer, [ask], steps)
      : pushEffectFrame(state, { frame: "whenRevealed", sourceId: banks[0] ?? "none", actor: state.firstPlayer, peril: false, effectId: "brandywine-sandbank", instructions: [ask], cancel: null, blockCancel: null }, steps);
    return { state: asked, remaining: 0 };
  }
  for (const id of banks) {
    const placed = placeOnBank(next, id, remaining, cards, steps);
    next = placed.state;
    remaining -= placed.placed;
  }
  return { state: next, remaining };
}

/** BrandywineSandbank: the first player names the copy that takes the progress first; what it leaves goes on to the other copy and then where it was headed. */
export function chooseBank(state: ScenarioState, instruction: InstructionOf<"BrandywineSandbank">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = typeof instruction.amount === "number" ? instruction.amount : 0;
  if (!focus.chosen) {
    return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.first-player")) }, banksOf(state, ctx.cards));
  }
  const first = placeOnBank(state, focus.chosen, amount, ctx.cards, steps);
  const left = amount - first.placed;
  if (left <= 0) return first.state;
  if (instruction.rest === "location") return first.state.activeLocation ? placeProgress(first.state, first.state.activeLocation, left, ctx, steps) : first.state;
  const before = steps.length;
  const placed = placeQuestProgress(first.state, left, ctx.cards, steps, (current) => !restricted(current, ctx, "advance").length, instruction.rest === "questing");
  return afterProgress(placed, before, ctx, steps);
}

/** BrandywineChargeRaft: the attacking enemy is charged to the Raft of the defending player until the end of the round, noted as the seat plus 1. */
export function chargeRaft(state: ScenarioState, seat: number, sourceId: string | null): ScenarioState {
  const enemyId = state.pendingAttack?.enemyId;
  if (!enemyId) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: enemyId, sourceId: sourceId ?? enemyId, stat: "brandywineDamageCostsRaft", amount: seat + 1, until: "endOfRound" }] };
}

/** Damage just dealt to an enemy that holds `brandywineDamageCostsRaft` removes as many tokens from the Raft of each defending player who was charged for it. */
export function damageCostsRaft(state: ScenarioState, enemyId: string, dealt: number, cards: Cards): ScenarioState {
  return state.modifiers
    .filter((modifier) => modifier.instanceId === enemyId && modifier.stat === "brandywineDamageCostsRaft")
    .reduce((next, modifier) => removeRaftTokens(next, modifier.amount - 1, dealt, cards), state);
}

/** Zealous Beaver (310102:A:2): the damage its attack would deal is canceled and as many tokens leave the Raft of the damaged character's player, else null. */
export function damageToRaft(state: ScenarioState, enemyId: string, assigned: string, raw: number, cards: ReadonlyMap<string, PrintedCard>): ScenarioState | null {
  if (raw <= 0 || !flagged(state, enemyId, "brandywineDamageToRaft")) return null;
  const seat = state.cards[assigned]?.controller ?? state.cards[enemyId]?.controller ?? state.firstPlayer;
  return flagged(state, "table", "brandywineRaftBecomesDamage") || raftOf(state, seat, cards) ? removeRaftTokens(state, seat, raw, cards) : null;
}
