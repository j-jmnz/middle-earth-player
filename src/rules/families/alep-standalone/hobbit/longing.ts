// Rules: alep.the-hobbit-boons-area (data/rules/entries.json); ledger lines 503023:A:1, 503023:A:2. Longing for Home: once it lies in a hand or a discard pile it attaches itself to the hero its owner controls with the highest Willpower, as a Condition
// attachment; the settle sweep does it, so a draw, a search and a discard all end the same way. The -2 Willpower and the shuffle back are the records of the card.
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { LONGING } from "./boons.ts";
import { ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { lastPickedCard } from "../../play/refs.ts";

/** The effect id of the owner's choice of host when two heroes tie for the highest Willpower (the table words its sheet by it). */
export const LONGING_FRAME = "hobbit:longing";

/** The heroes the seat controls with the highest Willpower now, in play order. */
export function topWillpowerHeroes(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  const heroes = Object.values(state.cards).filter((card) => card.controller === seat && inPlay(card.zone) && card.asAttachment == null && printedOf(ctx.cards, card.code).type === "hero");
  const power = (id: string): number => modifiedStat(state, state.cards[id] as NonNullable<ScenarioState["cards"][string]>, "willpower", ctx.cards);
  const top = Math.max(-1, ...heroes.map((card) => power(card.id)));
  return heroes.filter((card) => power(card.id) === top).map((card) => card.id);
}

// Longing for Home goes to the host as a Condition attachment under its owner's control.
function attachLonging(state: ScenarioState, id: string, host: string, seat: number): ScenarioState {
  return updateCard(attachTo(moveCard(state, id, { zone: "attached" }), id, host), id, { face: "up", asAttachment: true, controller: seat });
}

/** AttachLongingToPicked (503023:A:1): the source, in a hand or a discard pile, attaches to the picked hero. */
export function attachLongingToPicked(state: ScenarioState, sourceId: string | null): ScenarioState {
  const host = lastPickedCard(state);
  const card = sourceId == null ? undefined : state.cards[sourceId];
  const seat = card?.owner ?? card?.controller;
  if (!card || host == null || seat == null || (card.zone !== "hand" && card.zone !== "discard")) return state;
  const rest = (state.hobbit?.asked ?? []).filter((id) => id !== card.id);
  const attached = attachLonging(state, card.id, host, seat);
  return state.hobbit == null ? attached : { ...attached, hobbit: { ...state.hobbit, asked: rest } };
}

/** The settle sweep: each Longing for Home in a hand or a discard pile attaches to the hero its owner controls with the highest Willpower; when heroes tie, its owner chooses among them (reading 12 of docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md). */
export function longingSweep(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.hobbit == null) return state;
  let next = state;
  for (const card of Object.values(state.cards)) {
    const seat = card.owner ?? card.controller;
    if (card.code !== LONGING || (card.zone !== "hand" && card.zone !== "discard") || seat == null) continue;
    const tied = topWillpowerHeroes(next, seat, ctx);
    const host = tied[0];
    if (host == null) continue;
    if (tied.length === 1) {
      next = attachLonging(next, card.id, host, seat);
      continue;
    }
    if ((next.hobbit?.asked ?? []).includes(card.id) || next.hobbit == null) continue;
    next = { ...next, hobbit: { ...next.hobbit, asked: [...(next.hobbit.asked ?? []), card.id] } };
    next = pushEffectFrame(next, { frame: "forced", sourceId: card.id, actor: seat, peril: false, effectId: LONGING_FRAME, instructions: [{ verb: "Pick", pick: { type: "hero", control: "you", hobbit: "topWillpower" } }, { verb: "AttachLongingToPicked" }], cancel: null, blockCancel: null, cause: ruleCause("alep.the-hobbit-boons-area") }, steps);
  }
  return next;
}
