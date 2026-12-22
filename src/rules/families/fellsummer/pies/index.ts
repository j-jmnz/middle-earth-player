// The rules only Pies for the Party (pies-for-the-party) needs: its verbs (src/catalog/families/fellsummer/pies.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Rules: rr.player-elimination, rr.replacement-effects (data/rules/entries.json).
import type { FellPart } from "../compose.ts";
import { attackForFood } from "./attack.ts";
import { foodForDamage } from "./combat.ts";
import { exchangeFood, foodTokens, loseFoodVerb, refillFood, removeDeckTop, takeFood } from "./food.ts";
import { piesPickMatches } from "./pick.ts";

export const part: FellPart = {
  verbs: ["PiesTakeFood", "PiesLoseFood", "PiesRefillFood", "PiesExchangeFood", "PiesRemoveDeckTop", "PiesAttackForFood"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "PiesTakeFood":
        return takeFood(state, focus.seat, instruction.tokens, ctx);
      case "PiesLoseFood":
        return loseFoodVerb(state, instruction, focus, ctx, steps);
      case "PiesRefillFood":
        return refillFood(state, instruction, focus, ctx, steps);
      case "PiesExchangeFood":
        return exchangeFood(state, instruction, focus, ctx, steps);
      case "PiesRemoveDeckTop":
        return removeDeckTop(state, focus.seat, instruction.amount);
      case "PiesAttackForFood":
        return attackForFood(state, focus, ctx, steps);
      default:
        return null;
    }
  },
  combat: { instead: foodForDamage },
  // "The number of resource tokens on your Food objective" (307057:A:2): the Food lies unattached in a play area, where no objective pick looks.
  amount: (state, amount, scope, ctx) => (amount.fell === "piesFoodTokens" ? foodTokens(state, scope.actor, ctx) : null),
  pick: (state, id, spec, _at, ctx) => piesPickMatches(state, id, spec, ctx),
};
