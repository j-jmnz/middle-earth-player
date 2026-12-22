// Rules: alep.attribute-tokens, alep.faq-308010, alep.faq-310076, alep.faq-505062 (data/rules/entries.json); ledger lines 308004:A:1, 308005:A:2, 308010:A:1, 505062:B:2.
// The conditions `fellAttributeRoom`, `fellMainQuestLeft`, `fellUnderLimit`, `fellActiveThreat`, `fellGiftedAttach` and `fellOtherControlsSubject`: room for another attribute token, quest points left on the main quest card, fewer copies in play than characters with the limiting trait.
import type { Condition } from "../../../catalog/boundary.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import { mirrorActiveOf } from "../alep-standalone/mirror/active.ts";
import { activeOf } from "../breaking/areas.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { questPointsOf } from "../../quest/quest.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import { giftedAttach, otherControls } from "./gifts.ts";
import { tokenRoom } from "./tokens.ts";

/** The Fell Summer conditions (`fell*` kinds); null for any other condition. */
export function fellSummerHolds(state: ScenarioState, condition: Condition, scope: Scope, ctx: ReduceContext): boolean | null {
  const source = scope.sourceId ? state.cards[scope.sourceId] : undefined;
  switch (condition.kind) {
    case "fellAttributeRoom":
      return source != null && tokenRoom(state, source.id, condition.stat, ctx);
    case "fellMainQuestLeft": {
      const stage = state.questStage ? state.cards[state.questStage] : undefined;
      const points = stage ? questPointsOf(state, stage, ctx.cards) : null;
      return stage != null && points != null && points - stage.progress >= condition.min;
    }
    case "fellActiveThreat": {
      // alep.faq-310076: with several active locations only one is considered, the first player's choice, so any one that holds enough counts. Apart from that each player's own is theirs
      // (separate stages, The Mirror of Galadriel).
      const own = state.mirror ? [mirrorActiveOf(state, scope.actor)] : state.separate ? [activeOf(state, scope.actor)] : [state.activeLocation, state.secondActiveLocation];
      return own.some((id) => {
        const active = id ? state.cards[id] : undefined;
        return active != null && inPlay(active.zone) && modifiedStat(state, active, "threat", ctx.cards) >= condition.min;
      });
    }
    case "fellGiftedAttach":
      return giftedAttach(state, scope.subject, scope.other, scope.eventSeat, ctx);
    case "fellOtherControlsSubject":
      return otherControls(state, scope.subject, scope.sourceId);
    case "fellUnderLimit": {
      if (!source) return false;
      const name = printedOf(ctx.cards, source.code).name;
      const limit = constantInstructions(state, ctx).find((item) => item.source.code === source.code && item.instruction.verb === "LimitPerTrait")?.instruction;
      const trait = limit?.verb === "LimitPerTrait" ? limit.trait : null;
      if (!trait) return true;
      const copies = Object.values(state.cards).filter((card) => card.zone === "attached" && printedOf(ctx.cards, card.code).name === name).length;
      const room = Object.values(state.cards).filter((card) => inPlay(card.zone) && card.zone !== "attached" && printedOf(ctx.cards, card.code).type !== "enemy" && hasTrait(state, card.id, trait, ctx)).length;
      return copies < room;
    }
    default:
      return null;
  }
}
