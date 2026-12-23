// The rules only Strange News in Bree (strange-news-in-bree) needs: its verbs (src/catalog/families/fellsummer/bree.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Name the rule ids a hook implements.
// Rules: rr.forced, rr.cannot, rr.cost, rr.the-letter-x (data/rules/entries.json).
import type { Instruction } from "../../../../catalog/boundary.ts";
import { modifiedStat } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import { flagged, inPlay, type ScenarioState } from "../../../core/state.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { defeatSideQuest } from "../../sidequests/quest.ts";
import type { FellPart } from "../compose.ts";
import { marketPay, morePayers } from "./market.ts";
import { lastGasps } from "./last-gasps.ts";
import { loseTurnedAway } from "./loss.ts";
import { turnCostliest } from "./schemes.ts";
import { discardStash, returnStashed, stashCost, stashRandom, stashedBy } from "./stash.ts";
import { flipEmptyTown, flipTown, placeOnTown, townDamageFits, townTakes } from "./town.ts";

/** Half of Susie the Spider's remaining hit points, rounded up (308012:A:2); 0 with her out of play. */
function halfSusie(state: ScenarioState, ctx: ReduceContext): number {
  const susie = Object.values(state.cards).find((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).name === "Susie the Spider");
  return susie ? Math.ceil(Math.max(0, modifiedStat(state, susie, "hitPoints", ctx.cards) - susie.damage) / 2) : 0;
}

/** The highest printed cost among the cards the first player controls, a card with no cost counting 0 (308013:A:2). */
function highestCostControlled(state: ScenarioState, ctx: ReduceContext): number {
  return Math.max(0, ...Object.values(state.cards).filter((card) => inPlay(card.zone) && card.controller === state.firstPlayer).map((card) => printedOf(ctx.cards, card.code).cost ?? 0));
}

/** "Remove 2 progress from a side quest in play" to travel (308029:A:2, rr.travel): with no side quest holding that much, the players cannot travel. */
function removalUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  if (instruction.verb !== "RemoveProgressFrom" || instruction.target !== "picked") return false;
  const code = state.cards[locationId]?.code ?? "";
  const pick = effectsOf(ctx, code).filter((effect) => effect.timing === "travel").flatMap((effect) => effect.instructions).find((other) => other.verb === "Pick");
  return pick?.verb === "Pick" && pickCandidates(state, pick.pick, state.firstPlayer, [], locationId, ctx).length === 0;
}

export const part: FellPart = {
  travel: { unpayable: removalUnpayable },
  verbs: ["BreeTownArrives", "BreeFlipWhenEmpty", "BreeFlipTown", "BreeDefeatQuest", "BreeStashRandom", "BreeReturnStashed", "BreeDiscardStash", "BreeMarketPay", "BreeTurnCostliest", "BreeLastGasps", "BreePlaceOnTown"],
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
      case "BreeTurnCostliest":
        return turnCostliest(state, instruction, focus, ctx, steps);
      case "BreeLastGasps":
        return lastGasps(state, instruction, focus, ctx, steps);
      case "BreePlaceOnTown":
        return placeOnTown(state, instruction.amount, ctx, steps);
      default:
        return null;
    }
  },
  settle: { sweep: (state, ctx, steps) => loseTurnedAway(flipEmptyTown(state, ctx, steps), ctx) },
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
  condition: (state, condition, scope, ctx) => {
    if (condition.kind !== "fell") return null;
    switch (condition.is) {
      case "breeCanPayMore":
        return morePayers(state, scope.actor, scope.subject, ctx.cards).length > 0;
      case "breePlayedElsewhere":
        return state.played?.findLast((entry) => entry.id === scope.subject)?.elsewhere === true;
      case "breeTownTakes":
        return townTakes(state, ctx);
      case "breeTownOrLocationTakes":
        return state.activeLocation != null || townTakes(state, ctx);
      case "breeTownDamageFits":
        return townDamageFits(state, ctx);
      default:
        return null;
    }
  },
  pick: (state, id, spec) => spec.fell !== "breeDamageable" || !flagged(state, id, "cannotTakeDamage"),
  pool: (state, spec, asking, sourceId) => (spec.fell === "breeStash" ? (sourceId ? stashedBy(state, sourceId, asking) : []) : null),
};
