// The rules only Strange News in Bree (strange-news-in-bree) needs: its verbs (src/catalog/families/fellsummer/bree.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Name the rule ids a hook implements.
// Rules: rr.forced, rr.cannot, rr.cost, rr.the-letter-x (data/rules/entries.json).
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import { inPlay, type ScenarioState } from "../../../core/state.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { defeatSideQuest } from "../../sidequests/quest.ts";
import type { FellPart } from "../compose.ts";
import { marketPay, morePayers } from "./market.ts";
import { turnSlain } from "./orc-eyes.ts";
import { discardStash, returnStashed, stashCost, stashRandom, stashedBy } from "./stash.ts";
import { flipEmptyTown, flipTown } from "./town.ts";

/** Half of Susie the Spider's remaining hit points, rounded up (308012:A:2); 0 with her out of play. */
function halfSusie(state: ScenarioState, ctx: ReduceContext): number {
  const susie = Object.values(state.cards).find((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).name === "Susie the Spider");
  return susie ? Math.ceil(Math.max(0, modifiedStat(state, susie, "hitPoints", ctx.cards) - susie.damage) / 2) : 0;
}

/** The highest printed cost among the cards the first player controls, a card with no cost counting 0 (308013:A:2). */
function highestCostControlled(state: ScenarioState, ctx: ReduceContext): number {
  return Math.max(0, ...Object.values(state.cards).filter((card) => inPlay(card.zone) && card.controller === state.firstPlayer).map((card) => printedOf(ctx.cards, card.code).cost ?? 0));
}

export const part: FellPart = {
  verbs: ["BreeTownArrives", "BreeFlipWhenEmpty", "BreeFlipTown", "BreeDefeatQuest", "BreeStashRandom", "BreeReturnStashed", "BreeDiscardStash", "BreeMarketPay"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "BreeTownArrives":
      case "BreeFlipWhenEmpty":
        return state;
      case "BreeFlipTown":
        return focus.sourceId ? flipTown(state, focus.sourceId, ctx, steps) : state;
      case "BreeDefeatQuest":
        return focus.sourceId && state.staging.includes(focus.sourceId) ? defeatSideQuest(state, focus.sourceId, ctx, steps) : state;
      case "BreeStashRandom":
        return stashRandom(state, focus.sourceId, steps);
      case "BreeReturnStashed":
        return returnStashed(state, frameScope(state, focus.seat, focus.sourceId).picked?.at(-1));
      case "BreeDiscardStash":
        return discardStash(state, focus.sourceId);
      case "BreeMarketPay":
        return marketPay(state, instruction, focus, frameScope(state, focus.seat, focus.sourceId).subject, ctx.cards);
      default:
        return null;
    }
  },
  combat: { instead: turnSlain },
  settle: { sweep: (state, ctx, steps) => flipEmptyTown(state, ctx, steps) },
  amount: (state, amount, scope, ctx) => {
    switch (amount.fell) {
      case "breeHalfSusie":
        return halfSusie(state, ctx);
      case "breeHighestCost":
        return highestCostControlled(state, ctx);
      case "breeStashCost":
        return scope.sourceId ? stashCost(state, scope.sourceId, ctx.cards) : 0;
      default:
        return null;
    }
  },
  condition: (state, condition, scope, ctx) => (condition.kind === "fell" && condition.is === "breeCanPayMore" ? morePayers(state, scope.actor, scope.subject, ctx.cards).length > 0 : null),
  pool: (state, spec, asking, sourceId) => (spec.fell === "breeStash" ? (sourceId ? stashedBy(state, sourceId, asking) : []) : null),
};
