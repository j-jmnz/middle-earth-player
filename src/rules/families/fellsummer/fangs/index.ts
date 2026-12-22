// The rules only Fangs in the Dark (fangs-in-the-dark) needs: its verbs (src/catalog/families/fellsummer/fangs.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Name the rule ids a hook implements.
import { isAllyLike, printedOf } from "../../../core/printed.ts";
import { lastPickedSeat } from "../../play/refs.ts";
import type { FellPart } from "../compose.ts";
import { createBreeLandersDeck } from "./deal.ts";
import { breeDeckStands, engagePrevious, jackWithResources, pickSeat, revealBree, searchHighestAttack, spendFromJack, turnOver } from "./verbs.ts";

export const part: FellPart = {
  verbs: ["FangsBreeDeck", "FangsRevealBree", "FangsPickSeat", "FangsEngagePrevious", "FangsTurnOver", "FangsSpendFromJack", "FangsSearchHighestAttack"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "FangsBreeDeck":
        return createBreeLandersDeck(state, ctx);
      case "FangsRevealBree":
        return revealBree(state, instruction, focus, steps);
      case "FangsPickSeat":
        return pickSeat(state, instruction, focus, steps);
      case "FangsEngagePrevious":
        return engagePrevious(state, instruction, focus, ctx, steps);
      case "FangsTurnOver":
        return turnOver(state, focus, ctx, steps);
      case "FangsSpendFromJack":
        return spendFromJack(state, instruction);
      case "FangsSearchHighestAttack":
        return searchHighestAttack(state, instruction, focus, ctx, steps);
      default:
        return null;
    }
  },
  // rr.travel: a Travel cost that cannot be paid bars the location (309064:A:2).
  travel: { unpayable: (state, instruction) => instruction.verb === "FangsSpendFromJack" && !jackWithResources(state, instruction.amount) },
  condition: (state, condition) => {
    if (condition.kind !== "fell") return null;
    if (condition.is === "fangsBreeDeckHasCards") return breeDeckStands(state);
    return condition.is === "fangsSeatPicked" ? lastPickedSeat(state) != null : null;
  },
  // 309064:A:1. The Bree-landers' allies are objective allies (isAllyLike).
  amount: (state, amount, _scope, ctx) => {
    if (amount.fell !== "fangsBreeAllies") return null;
    if (state.ally == null) return 0;
    return (state.seats[state.ally]?.play ?? []).filter((id) => isAllyLike(printedOf(ctx.cards, state.cards[id]?.code ?? ""))).length;
  },
};
