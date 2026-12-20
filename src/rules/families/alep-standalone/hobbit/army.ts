// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-stages (data/rules/entries.json); ledger lines 503006:A:1, 503052:A:1. The last stage's cards: what leaves the Stage 6 pile (Bolg to the staging area, the objectives set aside, each player's Army enemies engaged)
// and Crazy Cob's attack on a character.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pileOf } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { engageWith } from "../../../quest/quest.ts";
import { askTarget } from "../../../windows/choices.ts";
import { attackNowFromStaging } from "../../south/watcher.ts";
import { lastPickedCard } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import { STAGE_PILES } from "./types.ts";

const matches = (ctx: ReduceContext, code: string, instruction: { code?: string; trait?: string; type?: string; exceptTrait?: string }): boolean => {
  const printed = printedOf(ctx.cards, code);
  return (instruction.code == null || instruction.code === code) && (instruction.trait == null || printed.traits.includes(instruction.trait)) && (instruction.type == null || printed.type === instruction.type) && (instruction.exceptTrait == null || !printed.traits.includes(instruction.exceptTrait));
};

/** MoveFromStagePile (503006:A:1): the cards of the pile that match (a code, a Trait, a type) go to the staging area or are set aside, faceup. */
export function moveFromStagePile(state: ScenarioState, instruction: InstructionOf<"MoveFromStagePile">, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const id of pileOf(state, STAGE_PILES[instruction.stage])) {
    const card = state.cards[id];
    if (!card || !matches(ctx, card.code, instruction)) continue;
    next = updateCard(moveCard(next, id, { zone: instruction.to === "staging" ? "staging" : "setAside" }), id, { face: "up" });
  }
  return next;
}

/** SearchStagePile (503006:A:1): the acting player chooses up to `count` cards of the pile with different titles that match and engages them, one at a time (the answer comes back as `focus.chosen`); with fewer titles in the pile, as many as exist. */
export function searchStagePile(state: ScenarioState, instruction: InstructionOf<"SearchStagePile">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const left = instruction.left ?? instruction.count;
  const options: string[] = [];
  const titles = new Set<string>();
  for (const id of pileOf(state, STAGE_PILES[instruction.stage])) {
    const card = state.cards[id];
    const title = card ? printedOf(ctx.cards, card.code).name : "";
    if (card && matches(ctx, card.code, instruction) && !titles.has(title)) {
      titles.add(title);
      options.push(id);
    }
  }
  const taken = new Set((instruction.taken ?? []).map((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").name));
  const open = options.filter((id) => !taken.has(printedOf(ctx.cards, state.cards[id]?.code ?? "").name));
  if (left <= 0 || open.length === 0) return state;
  if (focus.chosen == null || !open.includes(focus.chosen)) {
    if (open.length === 1) return searchStagePile(state, instruction, { ...focus, chosen: open[0] }, ctx, steps);
    return askTarget(state, { instruction: { ...instruction, left }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, open);
  }
  const next = engageWith(updateCard(state, focus.chosen, { face: "up" }), focus.seat, focus.chosen, steps);
  return left > 1 ? searchStagePile(next, { ...instruction, left: left - 1, taken: [...(instruction.taken ?? []), focus.chosen] }, { ...focus, chosen: undefined }, ctx, steps) : next;
}

/** AttackPickedCharacter (503052:A:1, the erratum): the source enemy in the staging area makes an immediate attack on the player who controls the picked character, which must be declared as the defender. */
export function attackPickedCharacter(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const target = lastPickedCard(state);
  const controller = target == null ? null : (state.cards[target]?.controller ?? null);
  if (focus.sourceId == null || controller == null) return state;
  const begun = attackNowFromStaging(state, focus.sourceId, controller, ctx, steps, { shadow: true });
  const attack = begun.pendingAttack;
  return attack ? { ...begun, pendingAttack: { ...attack, mustDefend: "poison" } } : begun;
}
