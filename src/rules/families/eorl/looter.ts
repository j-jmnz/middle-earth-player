// Rules: alep.looter-x, alep.loot-piles (data/rules/entries.json).
// Looter X (A Long-extended Party's Children of Eorl, docs/scenarios/oaths-of-the-rohirrim.md, Vocabulary): "After you engage an enemy with the looter keyword, place a random card from your hand and the top X cards of your deck into that enemy's
// loot pile. This is done every time an enemy with the looter keyword engages a player, even if there are already cards in that enemy's loot pile." A loot pile is a faceup pile of player cards under the enemy: not in play, in no player's
// control (`loot` on the card, `owner` the seat it came from), and its cards are blank except for cost, sphere and card type (textBlank, families/attachments/hold.ts). A hand or deck with fewer cards gives what it has. An enemy whose text box is blank
// or that lost its keywords has no Looter (looterOf).
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedKeywordsBlank } from "../../core/keywords.ts";
import { nextUint } from "../../core/seed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import { stackedUnder, stackUnder } from "../../core/zones.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { queueHeard } from "../defense/listen.ts";
import { returnAfterAttack, spendEngagedMark } from "./engage.ts";

/** The cards in the loot pile of an enemy or objective, the first placed first. An enemy or objective with none still has a loot pile. */
export function lootPile(state: ScenarioState, hostId: string): string[] {
  return stackedUnder(state, hostId, (card) => card.loot === true);
}

/** The X of the card's Looter keyword: null when it has none, its text box is blank or it lost its keywords (a card that lost them keeps what an effect gave, which no Looter is). Looter 0 is a keyword too: 0 is not null. */
export function looterOf(state: ScenarioState, id: string, ctx: ReduceContext): number | null {
  const card = state.cards[id];
  if (!card || flagged(state, id, "losesKeywords") || printedKeywordsBlank(state, id, ctx.cards)) return null;
  return ctx.cards.get(card.code)?.keywords.looter ?? null;
}

/** The engagement the event announces, when the enemy that engaged the player has the looter keyword: the keyword resolves in a frame pushed under the Responses to the engagement, as Boarding does (families/sea/boarding.ts). Any other event changes nothing. */
export function looterEngaged(heard: ScenarioState, event: GameEvent, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // The two enemy marks of The Battle for the Beacon ride the same two events: an engagement spends the mark of Surprise Attack, the end of an attack returns the enemy it marked (engage.ts); each stops at its first flag check.
  const state = event.trigger === "attackResolved" ? returnAfterAttack(heard, event, steps) : spendEngagedMark(heard, event);
  if (event.trigger !== "engaged" || event.seat == null || event.subject == null) return state;
  const enemy = state.cards[event.subject];
  if (!enemy || enemy.zone !== "engaged" || looterOf(state, enemy.id, ctx) == null) return state;
  return pushEffectFrame(state, { frame: "forced", sourceId: event.subject, actor: event.seat, peril: false, effectId: `${enemy.code}:looter`, instructions: [{ verb: "ResolveLooter" }], cancel: null, blockCancel: null, cause: ruleCause("alep.looter-x") }, steps);
}

/** An enemy that engages a player without the `engaged` event (the next player's engagement of a card that does not announce it, a card put into play engaged with the first player): a Looter enemy resolves the keyword at once, as it would on the event. Any other enemy changes nothing, and no step is added. */
export function looterEngagedSilently(state: ScenarioState, enemyId: string, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return looterEngaged(state, { trigger: "engaged", seat, subject: enemyId }, ctx, steps);
}

const toPile = (state: ScenarioState, id: string, enemyId: string, seat: number): ScenarioState => stackUnder(state, id, enemyId, { face: "up", controller: null, owner: seat, loot: true });

/** ResolveLooter: a random card of the actor's hand, then the top X cards of their deck, go into the source enemy's loot pile. */
export function resolveLooter(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const enemyId = focus.sourceId;
  const enemy = enemyId ? state.cards[enemyId] : undefined;
  const seat = state.seats[focus.seat];
  const count = enemyId ? looterOf(state, enemyId, ctx) : null;
  if (!enemyId || !enemy || !seat || count == null) return state;
  let next = state;
  if (seat.hand.length > 0) {
    const at = nextUint(next.seed, next.seedCursor) % seat.hand.length;
    next = toPile({ ...next, seedCursor: next.seedCursor + 1 }, seat.hand[at] ?? "", enemyId, focus.seat);
  }
  for (const id of seat.deck.slice(0, count)) next = toPile(next, id, enemyId, focus.seat);
  // "After resolving the looter keyword on an enemy" (300058:A:3): heard only when a card in the game waits for it, so no other game queues it.
  return queueHeard(next, ctx, { trigger: "lootResolved", seat: focus.seat, cardId: enemyId, subject: enemyId });
}
