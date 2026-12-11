// Rules: rr.engaged, rr.first-player, rr.step-5-1 (data/rules/entries.json); ledger lines 305161:A:1, 305162:A:1, 305163:A:1.
//
// EngageSeatBy: "At the beginning of the encounter phase, <enemy> engages the player with the highest threat (the most cards in hand, the fewest characters)". The measure is read when the Forced effect resolves, for each player still in the game; the first player chooses among
// the players that tie (a target choice "seat:N", as EngageSeatWithMost in the haradrim family). The enemy is engaged with no engagement check, from the staging area or from another player's play area (an engagement by effect moves it, rr.engaged, faq.next-player); an enemy already engaged with the named player does nothing
// (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Assassins).
import type { Instruction } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { flagged, livingSeats, type ScenarioState } from "../../../core/state.ts";
import { characters } from "../../../combat/combat.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { engageEnemy, engageWith } from "../../../quest/quest.ts";
import { effectData } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";

type Measure = Extract<Instruction, { verb: "EngageSeatBy" }>["measure"];

/** The number each seat is ranked by, and whether the most or the least of it wins. */
function measureOf(state: ScenarioState, seat: number, measure: Measure, ctx: ReduceContext): number {
  if (measure === "highestThreat") return state.seats[seat]?.threat ?? 0;
  if (measure === "mostCardsInHand") return state.seats[seat]?.hand.length ?? 0;
  return characters(state, seat, ctx.cards).length;
}

export function engageSeatBy(state: ScenarioState, instruction: Extract<Instruction, { verb: "EngageSeatBy" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = focus.sourceId;
  const enemy = id ? state.cards[id] : undefined;
  if (!id || !enemy || (enemy.zone !== "staging" && enemy.zone !== "engaged") || flagged(state, id, "cannotBeEngaged")) return state;
  const seats = livingSeats(state);
  if (seats.length === 0) return state;
  const fewest = instruction.measure === "fewestCharacters";
  const values = seats.map((seat) => ({ seat, value: measureOf(state, seat, instruction.measure, ctx) }));
  const best = fewest ? Math.min(...values.map((entry) => entry.value)) : Math.max(...values.map((entry) => entry.value));
  const options = values.filter((entry) => entry.value === best).map((entry) => `seat:${entry.seat}`);
  const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) {
    if (!effectData(state)) return { ...state, failure: `${instruction.verb} needs a choice, and no effect is asking` };
    return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  }
  const seat = Number(chosen.slice("seat:".length));
  // Already engaged with the named player: it does not engage again, so no "after it engages" line hears it.
  if (enemy.zone === "engaged") return enemy.controller === seat ? state : engageWith(state, seat, id, steps);
  return engageEnemy(state, seat, id, steps);
}
