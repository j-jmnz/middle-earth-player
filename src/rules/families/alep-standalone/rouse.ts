// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); ledger lines 500016:B:2 to 500022:B:2. Roused Hobbits: the first player chooses an enemy with the Trait that is engaged with a player; the card that flipped attaches to it and that player controls the card,
// so its `GrantTurncoat` constant (families/fellsummer/turncoat.ts) makes the enemy that player's ally. With no such enemy the card leaves the game.
import type { InstructionOf } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { engagedSeat } from "../../core/engaged.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import { flagged, inPlay, updateCard, type CardInstance, type ScenarioState } from "../../core/state.ts";
import { moveCard, type Destination } from "../../core/zones.ts";
import { attachSelf } from "../../interpret/effect-targeted.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

/** AttachToEngagedEnemy: the source attaches to the enemy the first player chooses among the engaged enemies with the Trait, and the player it is engaged with controls the source; with none it is removed from the game. */
export function attachToEngagedEnemy(state: ScenarioState, instruction: InstructionOf<"AttachToEngagedEnemy">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const source = focus.sourceId;
  if (!source || !state.cards[source]) return state;
  const candidates = Object.values(state.cards)
    .filter((card) => card.zone === "engaged" && printedOf(ctx.cards, card.code).traits.includes(instruction.trait))
    .map((card) => card.id);
  if (candidates.length === 0) return moveCard(state, source, { zone: "removed" });
  if (focus.chosen == null && candidates.length > 1 && effectData(state)) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, candidates);
  const host = focus.chosen != null && candidates.includes(focus.chosen) ? focus.chosen : candidates[0];
  if (!host) return state;
  const seat = engagedSeat(state, host) ?? state.firstPlayer;
  // "If either attached card or Roused Hobbits would leave play, remove both cards from the game": the enemy leaves the game, not the discard pile (removedWithHost on the source's own record removes the source with it).
  const attached = updateCard(attachSelf(state, source, host, ctx), source, { controller: seat, face: "B" });
  return { ...attached, modifiers: [...attached.modifiers, { instanceId: host, sourceId: source, stat: "removedWhenLeavesPlay", amount: 1, until: "endOfGame" }] };
}

/** "If either attached card or Roused Hobbits would leave play, remove both cards from the game" (500016:B:1), the Roused Hobbits' half: the card that holds `removesHostWhenLeaves` is discarded while attached, so the enemy it lay on leaves the game with it. A host that leaves first takes the Roused Hobbits to the removed zone (`removedWithHost`), which is not read here. */
export function removeHostWithIt(state: ScenarioState, current: CardInstance, dest: Destination, before: ScenarioState): ScenarioState {
  const host = current.zone === "attached" ? current.host : null;
  if (host == null || dest.zone === "removed" || dest.zone === "attached" || !flagged(before, current.id, "removesHostWhenLeaves") || !inPlay(state.cards[host]?.zone ?? "removed")) return state;
  // Both cards leave the game: the enemy, and the Roused Hobbits that has just gone to the discard pile.
  return moveCard(moveCard(state, host, { zone: "removed" }), current.id, { zone: "removed" });
}
