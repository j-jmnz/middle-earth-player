// Rules: rr.effects, rr.first-player, rr.the-word-choose (data/rules/entries.json); ledger line 904811:A:1 (Infiltration, Raid on the Grey Havens Nightmare). "Remove 1 resource from each hero in play. Distribute those resources as evenly as possible among Raider enemies in play or set aside":
// each hero with a resource gives one; every Raider enemy in the staging area, engaged or set aside gets the same share, and the first player chooses who gets each resource that is left over, one at a time. With no Raider anywhere the resources are lost.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { livingSeats, updateCard } from "../../core/state.ts";
import { askTarget } from "../../windows/choices.ts";
import type { Focus } from "../index.ts";
import { queueFront } from "../play/refs.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

// The Raider enemies in the staging area, engaged with a player, or set aside, in a fixed order.
function raiders(state: ScenarioState, ctx: ReduceContext): string[] {
  const ids = [...state.staging, ...livingSeats(state).flatMap((seat) => state.seats[seat]?.engaged ?? []), ...state.setAside];
  return ids.filter((id) => {
    const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
    return printed.type === "enemy" && printed.traits.includes("Raider");
  });
}

/** SpreadHeroResources: see the file's header. `left` (the resources still to hand out) and `given` (the Raiders that got one) are engine use: the verb asks one choice and queues itself. */
export function spreadHeroResources(state: ScenarioState, instruction: Verb<"SpreadHeroResources">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const to = raiders(state, ctx);
  let next = state;
  let left = instruction.left;
  const given = instruction.given ?? [];
  if (left == null) {
    // Each hero in play gives 1 resource.
    let total = 0;
    for (const seat of livingSeats(next)) {
      for (const id of next.seats[seat]?.heroes ?? []) {
        const hero = next.cards[id];
        if (hero && hero.resources > 0) {
          next = updateCard(next, id, { resources: hero.resources - 1 });
          total += 1;
        }
      }
    }
    if (to.length === 0 || total === 0) return next;
    const share = Math.floor(total / to.length);
    if (share > 0) for (const id of to) next = updateCard(next, id, { resources: (next.cards[id]?.resources ?? 0) + share });
    left = total % to.length;
  }
  if (left <= 0) return next;
  const open = to.filter((id) => !given.includes(id));
  // As many left as Raiders still without one: each gets one, and nobody chooses.
  if (open.length <= left) {
    for (const id of open) next = updateCard(next, id, { resources: (next.cards[id]?.resources ?? 0) + 1 });
    return next;
  }
  const chosen = focus.chosen && open.includes(focus.chosen) ? focus.chosen : undefined;
  const cause = currentCause(steps, UNATTRIBUTED);
  if (!chosen) return askTarget(next, { instruction: { ...instruction, left, given }, seat: next.firstPlayer, chosen: null, cause }, open);
  next = updateCard(next, chosen, { resources: (next.cards[chosen]?.resources ?? 0) + 1 });
  return left - 1 > 0 ? queueFront(next, [{ instruction: { ...instruction, left: left - 1, given: [...given, chosen] }, seat: focus.seat, chosen: null, cause }]) : next;
}
