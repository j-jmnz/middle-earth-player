// Rules: rr.in-play-and-out-of-play, faq.victory-display (data/rules/entries.json); ledger lines 500003:A:1, 500004:A:1. AddRandomSideQuestToStaging draws one set-aside encounter side quest by the game seed; RemoveEnemiesWithTrait takes the enemies with a Trait out of the game.
import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import { drawRandomSetAside } from "../../core/set-aside-draw.ts";
import { inPlay, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { moveEncounter } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

/** The side quest drawn enters the staging area faceup; the seed moves on only when a card was drawn. Nothing happens with no set-aside side quest without the Trait. */
export function addRandomSideQuestToStaging(state: ScenarioState, instruction: Extract<Instruction, { verb: "AddRandomSideQuestToStaging" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const drawn = drawRandomSetAside(state, (id) => {
    const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
    return printed.type === "encounter-side-quest" && !printed.traits.includes(instruction.exceptTrait);
  });
  if (!drawn) return state;
  return moveEncounter({ ...state, seedCursor: state.seedCursor + 1 }, drawn, "staging", focus.seat, ctx, steps);
}

/** Every enemy card with the Trait in play and in the encounter deck leaves the game ("Remove each Shirriff enemy in play and in the encounter deck", 500004:A:1). One in the victory display stays there with its victory points (rr.in-play-and-out-of-play). */
export function removeEnemiesWithTrait(state: ScenarioState, instruction: Extract<Instruction, { verb: "RemoveEnemiesWithTrait" }>, ctx: ReduceContext): ScenarioState {
  const ids = Object.values(state.cards)
    .filter((card) => (inPlay(card.zone) || card.zone === "encounterDeck") && printedOf(ctx.cards, card.code).type === "enemy" && printedOf(ctx.cards, card.code).traits.includes(instruction.trait))
    .map((card) => card.id);
  return ids.reduce((next, id) => (next.cards[id] && (inPlay(next.cards[id].zone) || next.cards[id].zone === "encounterDeck") ? moveCard(next, id, { zone: "removed" }) : next), state);
}
