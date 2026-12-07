// Rules: alep.looter-x, alep.loot-piles (data/rules/entries.json).
// Looter X (A Long-extended Party's Children of Eorl, docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): "After you engage an enemy with the looter keyword, place a random card from your hand and the top X cards of your deck into that enemy's
// loot pile. This is done every time an enemy with the looter keyword engages a player, even if there are already cards in that enemy's loot pile." A loot pile is a faceup pile of player cards under the enemy: not in play, in no player's
// control (`loot` on the card, `owner` the seat it came from). A hand or deck with fewer cards gives what it has.
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { nextUint } from "../../core/seed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** The cards in the loot pile of an enemy or objective, the first placed first. An enemy or objective with none still has a loot pile. */
export function lootPile(state: ScenarioState, hostId: string): string[] {
  return Object.values(state.cards)
    .filter((card) => card.loot === true && card.zone === "under" && card.host === hostId)
    .sort((left, right) => (left.stackedAt ?? 0) - (right.stackedAt ?? 0))
    .map((card) => card.id);
}

/** The engagement the event announces, when the enemy that engaged the player has the looter keyword: the keyword resolves in a frame pushed under the Responses to the engagement, as Boarding does (families/sea/boarding.ts). Any other event changes nothing. */
export function looterEngaged(state: ScenarioState, event: GameEvent, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (event.trigger !== "engaged" || event.seat == null || event.subject == null) return state;
  const enemy = state.cards[event.subject];
  if (!enemy || enemy.zone !== "engaged" || ctx.cards.get(enemy.code)?.keywords.looter == null) return state;
  return pushEffectFrame(state, { frame: "forced", sourceId: event.subject, actor: event.seat, peril: false, effectId: `${enemy.code}:looter`, instructions: [{ verb: "ResolveLooter" }], cancel: null, blockCancel: null, cause: ruleCause("alep.looter-x") }, steps);
}

function toPile(state: ScenarioState, id: string, enemyId: string, seat: number): ScenarioState {
  const at = lootPile(state, enemyId).length;
  return updateCard(moveCard(state, id, { zone: "under", locationId: enemyId }), id, { face: "up", controller: null, owner: seat, loot: true, stackedAt: at });
}

/** ResolveLooter: a random card of the actor's hand, then the top X cards of their deck, go into the source enemy's loot pile. */
export function resolveLooter(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const enemyId = focus.sourceId;
  const enemy = enemyId ? state.cards[enemyId] : undefined;
  const seat = state.seats[focus.seat];
  if (!enemyId || !enemy || !seat) return state;
  let next = state;
  if (seat.hand.length > 0) {
    const at = nextUint(next.seed, next.seedCursor) % seat.hand.length;
    next = toPile({ ...next, seedCursor: next.seedCursor + 1 }, seat.hand[at] ?? "", enemyId, focus.seat);
  }
  const count = ctx.cards.get(enemy.code)?.keywords.looter ?? 0;
  for (const id of seat.deck.slice(0, count)) next = toPile(next, id, enemyId, focus.seat);
  return next;
}
