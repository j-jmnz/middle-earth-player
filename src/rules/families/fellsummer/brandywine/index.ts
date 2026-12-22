// The rules only The Brandywine Pursuit (the-brandywine-pursuit) needs: its verbs (src/catalog/families/fellsummer/brandywine.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Name the rule ids a hook implements.
// The River deck is a pile (core/piles.ts) the shared part refills; the Raft is raft.ts, River cards going back river.ts, Sarn Ford sarn-ford.ts, Sandbank and the shadow charges progress.ts (rr.restricted, rr.active-location, rr.running-out-of-cards).
import { isAllyLike, printedOf } from "../../../core/printed.ts";
import { flagged, type ScenarioState, withMode } from "../../../core/state.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import { resolveAmount, frameScope } from "../../../interpret/amounts.ts";
import { reshuffleDiscard } from "../../../interpret/verbs.ts";
import type { FellPart } from "../compose.ts";
import { adderDiscard } from "./adder.ts";
import { chargeRaft, chooseBank, damageToRaft } from "./progress.ts";
import { announceOverRaft, canRemoveTokens, leavesAtACost, raftBars, raftEmpties, raftFodder, raftRoom, removeRaftTokensVerb, takeRafts } from "./raft.ts";
import { canEnter } from "../../play/enter.ts";
import { flip, riverReturn, riverSink } from "./river.ts";
import { clearForSarnFord, engageBrigands } from "./sarn-ford.ts";

/** "If the encounter deck is empty at any time, shuffle the encounter discard pile back into the encounter deck" (310110:B:2): in any phase, not only the quest phase. */
function reshuffleAnyTime(state: ScenarioState, steps: Parameters<typeof reshuffleDiscard>[1]): ScenarioState {
  if (state.encounterDeck.length > 0 || state.encounterDiscard.length === 0 || !flagged(state, "table", "brandywineReshuffle")) return state;
  return reshuffleDiscard(state, steps, "rr.running-out-of-cards");
}

export const part: FellPart = {
  verbs: ["BrandywineTakeRafts", "BrandywineRemoveRaftTokens", "BrandywineRaftLimit", "BrandywineNoteExplored", "BrandywineRiverReturn", "BrandywineRiverSink", "BrandywineClearForSarnFord", "BrandywineEngageBrigands", "BrandywineAdderDiscard", "BrandywineFlip", "BrandywineChargeRaft", "BrandywineSandbank"],
  run: (state, instruction, focus, ctx, steps) => {
    switch (instruction.verb) {
      case "BrandywineTakeRafts":
        return takeRafts(state, instruction);
      case "BrandywineRemoveRaftTokens":
        return removeRaftTokensVerb(state, instruction.who, resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx), focus, ctx);
      // A constant marker: raft.ts reads it.
      case "BrandywineRaftLimit":
        return state;
      case "BrandywineNoteExplored":
        return { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: focus.sourceId ?? "table", stat: "brandywineActiveExplored", amount: 1, until: "endOfRound" }] };
      case "BrandywineRiverReturn":
        return riverReturn(state, focus);
      case "BrandywineFlip":
        return flip(state, instruction.to, focus);
      case "BrandywineChargeRaft":
        return chargeRaft(state, focus.seat, focus.sourceId);
      case "BrandywineSandbank":
        return chooseBank(state, instruction, focus, ctx, steps);
      case "BrandywineRiverSink":
        return riverSink(state);
      case "BrandywineClearForSarnFord":
        return clearForSarnFord(state, ctx, steps);
      case "BrandywineEngageBrigands":
        return engageBrigands(state, instruction, ctx, steps);
      case "BrandywineAdderDiscard":
        return adderDiscard(state, focus, ctx, steps);
      default:
        return null;
    }
  },
  combat: { instead: (state, enemyId, assigned, raw, ctx) => damageToRaft(state, enemyId, assigned, raw, ctx.cards) },
  settle: { sweep: (state, ctx, steps) => announceOverRaft(reshuffleAnyTime(state, steps), ctx) },
  play: (state, cardId, ctx, how) => raftBars(state, cardId, ctx, how),
  playReason: (state, cardId, ctx) => (raftBars(state, cardId, ctx) ? "Makeshift Raft has no room for another character, Item or Mount" : null),
  pick: (state, id, spec, _at, ctx) => {
    if (spec.fell === "brandywineRaftFodder") return raftFodder(state, id, ctx);
    if (spec.fell === "brandywineLeaves") return leavesAtACost(state, id);
    if (spec.fell !== "brandywineAllyItemMount") return true;
    return isAllyLike(printedOf(ctx.cards, state.cards[id]?.code ?? "")) || ["Item", "Mount"].some((trait) => hasTrait(state, id, trait, ctx));
  },
  condition: (state, condition, scope, ctx) => {
    if (condition.kind !== "fell") return null;
    switch (condition.is) {
      case "brandywineActiveExplored":
        return flagged(state, "table", "brandywineActiveExplored");
      case "brandywineNoneExplored":
        return !flagged(state, "table", "brandywineActiveExplored");
      case "brandywineCanRemove":
        return canRemoveTokens(state, scope.actor, condition.min ?? 1, ctx);
      case "brandywineCanRemoveActive":
        return canRemoveTokens(state, scope.actor, resolveAmount(state, { stat: "threat", of: "activeLocation" }, scope, ctx), ctx);
      case "brandywineRaftEmpties":
        return raftEmpties(state, scope.actor, condition.min ?? 1, ctx);
      case "brandywineRaftEmptiesActive":
        return raftEmpties(state, scope.actor, resolveAmount(state, { stat: "threat", of: "activeLocation" }, scope, ctx), ctx);
      case "brandywineRaftRoom":
        return raftRoom(state, scope.actor, ctx);
      case "brandywineAllyCanEnter":
        return (state.seats[scope.actor]?.hand ?? []).some((id) => isAllyLike(printedOf(ctx.cards, state.cards[id]?.code ?? "")) && (printedOf(ctx.cards, state.cards[id]?.code ?? "").cost ?? 0) <= 3 && canEnter(state, id, ctx));
      default:
        return null;
    }
  },
  // "Skip the resource ... phase" (310110:B:1): the round begins at the encounter phase (planning, travel and quest are skipped by their own table flags and brandywineSkipQuest).
  round: { start: (state) => (flagged(state, "table", "brandywineSkipQuest") ? withMode(state, "optionalEngage") : null) },
};
