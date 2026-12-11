// Rules: rr.traits, rr.ownership-and-control, rr.in-play-and-out-of-play (data/rules/entries.json), alep.faq-300085; ledger lines 300085:B:1, 300085:B:2.
// The verbs, the pick filter and the condition src/catalog/families/alliance.ts adds: the two traits The Last Alliance names (StartSeat.traits, `traitPairs`), the characters of each, and the mark that widens a card's Trait words for the round (widen.ts).
import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";
import { characters } from "../../combat/combat.ts";
import { hasTrait, holds } from "../../interpret/conditions.ts";
import type { Scope } from "../../interpret/conditions.ts";
import type { Focus, RulesFamily } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { PickContext } from "../../interpret/pick.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import type { ScenarioState } from "../../core/state.ts";
import { markState } from "./mark.ts";
import { widenCondition } from "./widen.ts";

type More = Extract<Condition, { kind: "allianceMore" }>;

// The trait a seat's pair names as its first or second.
const traitOf = (state: ScenarioState, seat: number, which: "first" | "second"): string | null => state.traitPairs?.[seat]?.[which === "first" ? 0 : 1] ?? null;

function pick(state: ScenarioState, id: string, spec: PickSpec, at: PickContext, ctx: ReduceContext): boolean {
  if (spec.allianceTrait == null) return true;
  const trait = traitOf(state, at.seat, spec.allianceTrait);
  return trait != null && hasTrait(state, id, trait, ctx);
}

// The actor controls more characters with one of the pair's traits than with the other.
function condition(state: ScenarioState, condition: More, scope: Scope, ctx: ReduceContext): boolean {
  const mine = traitOf(state, scope.actor, condition.over);
  const other = traitOf(state, scope.actor, condition.over === "first" ? "second" : "first");
  if (mine == null || other == null) return false;
  const held = characters(state, scope.actor, ctx.cards);
  return held.filter((id) => hasTrait(state, id, mine, ctx)).length > held.filter((id) => hasTrait(state, id, other, ctx)).length;
}

// MarkAllianceText: the last picked card holds the mark for the round, its amount the seat of the contract's controller plus 1 (widen.ts reads it). Nothing happens for a seat that names no pair.
function mark(state: ScenarioState, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  if (!id || !state.cards[id] || state.traitPairs?.[focus.seat] == null) return state;
  return markState(state, id, focus.sourceId ?? id, focus.seat);
}

export const manifest: RulesFamily = {
  name: "alliance",
  verbs: ["MarkAllianceText"],
  run: (state: ScenarioState, instruction: Instruction, focus: Focus) => (instruction.verb === "MarkAllianceText" ? mark(state, focus) : null),
  pick,
  condition: (state, condition_, scope, ctx) => {
    if (condition_.kind === "allianceMore") return condition(state, condition_, scope, ctx);
    // A card with the mark reads the Trait word of its condition widened; a condition with nothing to widen is the table's.
    const widened = widenCondition(state, condition_, scope.sourceId);
    return widened === condition_ ? null : holds(state, widened, scope, ctx);
  },
};
