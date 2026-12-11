// Rules: rr.attacks-outside-the-combat-phase, rr.removed-from-game, rr.cancel, rr.first-player, rr.attachment-cards (data/rules/entries.json); ledger line 305157:A:1.
//
// AlliesAttackControllers: Bitter Betrayal's "the highest cost ally each player controls becomes an enemy and makes an immediate attack against the player who controls it. Then remove those allies from the game". The verb works in four parts. First every player's ally is picked (the highest
// printed cost; the first player chooses among allies that tie, rr.first-player), before anything changes. Then all the allies become enemies together: each lies in the staging area as an enemy would (a stand-in for the type change; it keeps its tokens and its attachments, a restriction is
// checked only as a card enters play) and none can defend or be chosen as an ally from then on. Then each makes its attack in player order, dealt a shadow card and made with the ally's Attack against its controller, who declares defenders; the next attack starts when the one before it
// ends (`queue`). Last, once the last attack has ended, all of them are removed from the game and their attachments are discarded. A player with no ally has no attack (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Massing treacheries).
import type { Instruction, PickSpec } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { inPlay, livingSeats, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { queueAtEnd } from "../../../combat/attack-end.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { askTarget } from "../../../windows/choices.ts";
import { effectData, leavePlay } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { attackNowFromStaging } from "../../south/watcher.ts";

type Betrayal = Extract<Instruction, { verb: "AlliesAttackControllers" }>;
type Attacker = { id: string; seat: number };

/** The ally each player picks: one that player controls, of the highest cost. */
const ALLY: PickSpec = { type: "ally", control: "you", highestCost: true };

/** Every attack has ended: the allies leave the game, the attachments they kept are discarded with them. */
function removeAll(state: ScenarioState, ids: readonly string[], ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  for (const id of ids) if (next.cards[id] && inPlay(next.cards[id]?.zone ?? "removed")) next = moveCard(leavePlay(next, id, ctx, steps), id, { zone: "removed" });
  return next;
}

/** The next attack of the queue; the instruction that follows it is queued on the attack, and with the queue empty the allies are removed. */
function attackNext(state: ScenarioState, queue: readonly Attacker[], all: readonly string[], ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  for (let index = 0; index < queue.length; index += 1) {
    const attacker = queue[index];
    if (!attacker) continue;
    const rest = queue.slice(index + 1);
    const attacking = attackNowFromStaging(next, attacker.id, attacker.seat, ctx, steps, { shadow: true });
    // The attack is in progress: the rest waits for its end. One that was not made (barred, the player gone) leaves the next to start at once.
    if (attacking.pendingAttack && attacking.pendingAttack.enemyId === attacker.id) return queueAtEnd(attacking, [{ verb: "AlliesAttackControllers", queue: rest, all: [...all] }], steps);
    next = attacking;
  }
  return removeAll(next, all, ctx, steps);
}

export function alliesAttackControllers(state: ScenarioState, instruction: Betrayal, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (instruction.queue) return attackNext(state, instruction.queue, instruction.all ?? [], ctx, steps);
  const seats = livingSeats(state);
  const picked: string[] = [...(instruction.picked ?? [])];
  let seen = instruction.seen ?? 0;
  // The first player's answer to a tie names the ally of the seat whose turn it was.
  if (focus.chosen != null) {
    picked.push(focus.chosen);
    seen += 1;
  }
  while (seen < seats.length) {
    const options = pickCandidates(state, ALLY, seats[seen] ?? 0, [], focus.sourceId, ctx);
    if (options.length > 1) {
      if (!effectData(state)) return { ...state, failure: `${instruction.verb} needs a choice, and no effect is asking` };
      return askTarget(state, { instruction: { ...instruction, picked, seen }, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
    }
    if (options[0] != null) picked.push(options[0]);
    seen += 1;
  }
  const attackers: Attacker[] = picked.flatMap((id) => (state.cards[id]?.controller == null ? [] : [{ id, seat: state.cards[id]?.controller ?? 0 }]));
  // All become enemies together, before the first attack.
  let next = state;
  for (const attacker of attackers) next = moveCard(next, attacker.id, { zone: "staging" });
  return attackNext(next, attackers, attackers.map((attacker) => attacker.id), ctx, steps);
}
