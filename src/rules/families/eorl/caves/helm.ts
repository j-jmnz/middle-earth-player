// Rules: alep.caves-movement, rr.move, rr.first-player, rr.next-player (data/rules/entries.json); ledger lines 304112:A:2, 304111:A:2, 304115:A:2, 304116:A:2, 304127:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and Helm's Horn).
// Helm's token moves by the cards, never by itself, and is no player's move: it announces nothing. "Toward the nearest player" is one grid step to a neighbour that is closer to a nearest player; no step is taken when a nearest player is at his cave ("if able");
// the first player chooses among equal steps. `undamagedCave`: directly to the one undamaged cave (the Horn's When Revealed). `nextPlayer`: directly to the cave of the next player in player order after a player on his cave, the first player picking that player among several (Alluring Paths, 304116:A:2).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { flagged, livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { undamagedCaves } from "./condition.ts";
import { caveOfSeat, distance, neighbors } from "./map.ts";

const setHelm = (state: ScenarioState, to: string): ScenarioState => (state.caves ? { ...state, caves: { ...state.caves, helm: to } } : state);

/** The caves of the players still in the game that are nearest to Helm, and how far they are. */
function nearest(state: ScenarioState): { at: string[]; steps: number } | null {
  const caves = state.caves;
  const helm = caves?.helm;
  if (!caves || !helm) return null;
  const marks = livingSeats(state).flatMap((seat) => (caveOfSeat(state, seat) ? [caveOfSeat(state, seat) ?? ""] : []));
  const steps = marks.map((id) => distance(caves, helm, id) ?? 99);
  const least = Math.min(...steps);
  return marks.length === 0 ? null : { at: marks.filter((_, index) => steps[index] === least), steps: least };
}

/** The neighbours of Helm's cave that are one step closer to a nearest player: the caves he may move to toward the nearest player. Empty when a nearest player is at his cave or no player has a token. */
export function stepsToward(state: ScenarioState): string[] {
  const caves = state.caves;
  const near = nearest(state);
  if (!caves?.helm || !near || near.steps === 0) return [];
  const helm = caves.helm;
  return neighbors(caves, helm).filter((id) => near.at.some((target) => (distance(caves, id, target) ?? 99) < near.steps));
}

/** The seats of the players on Helm's cave, in player order. */
function seatsAtHelm(state: ScenarioState): number[] {
  const helm = state.caves?.helm;
  return livingSeats(state).filter((seat) => helm != null && caveOfSeat(state, seat) === helm);
}

/** The cave of the next player in player order after `seat`; null when none or on Helm's own cave. */
function caveAfter(state: ScenarioState, seat: number): string | null {
  const order = livingSeats(state);
  const next = order[(order.indexOf(seat) + 1) % order.length];
  const cave = next != null ? caveOfSeat(state, next) : null;
  return cave && cave !== state.caves?.helm ? cave : null;
}

/** MoveHelm: Helm's token moves as `to` says. The first player picks among equal steps. */
export function moveHelm(state: ScenarioState, instruction: InstructionOf<"MoveHelm">, focus: Focus, steps: EngineStep[]): ScenarioState {
  if (instruction.to === "undamagedCave") {
    const [only] = undamagedCaves(state);
    return only && state.caves?.helm !== only ? setHelm(state, only) : state;
  }
  if (instruction.to === "nextPlayer") {
    // With several players on his cave the first player decides which one counts (304116:A:2); the options are the seats.
    const here = seatsAtHelm(state);
    const options = here.map((seat) => `seat:${seat}`);
    const [only] = here;
    if (only == null) return state;
    const taken = focus.chosen && options.includes(focus.chosen) ? Number(focus.chosen.slice(5)) : here.length === 1 ? only : null;
    if (taken == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("rr.first-player")) }, options);
    const cave = caveAfter(state, taken);
    return cave ? setHelm(state, cave) : state;
  }
  const options = stepsToward(state);
  const [only] = options;
  if (options.length === 0 || !only) return state;
  if (options.length === 1) return setHelm(state, only);
  if (focus.chosen && options.includes(focus.chosen)) return setHelm(state, focus.chosen);
  return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, ruleCause("alep.caves-movement")) }, options);
}

/** FlipHelm: the card with the code shows its other side, side A to side B and back, keeping its damage and shadow cards. Nothing without the card in play. */
export function flipHelm(state: ScenarioState, instruction: InstructionOf<"FlipHelm">): ScenarioState {
  const card = Object.values(state.cards).find((other) => other.code === instruction.code && other.zone === "staging");
  return card ? updateCard(state, card.id, { face: card.face === "B" ? "A" : "B" }) : state;
}

/** Why a sentinel character may not defend the attack in progress: the attacker is Helm on side A (the flag `sentinelBarOtherCaves`), the defender's player is not the player attacked and is not on Helm's cave (304112:A:2); null otherwise. Inert without the Caves Map. */
export function sentinelBarReason(state: ScenarioState, defenderId: string): string | null {
  const attack = state.pendingAttack;
  const caves = state.caves;
  const owner = state.cards[defenderId]?.controller;
  if (!caves || !attack || owner == null || owner === attack.seat || !flagged(state, attack.enemyId, "sentinelBarOtherCaves")) return null;
  return caveOfSeat(state, owner) !== caves.helm ? "Helm Hammerhand: players at other caves cannot use sentinel characters to defend his attacks" : null;
}
