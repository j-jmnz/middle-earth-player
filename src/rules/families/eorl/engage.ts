// Rules: rr.engaged (data/rules/entries.json); ledger lines 300034:A:1, 300037:A:2, 300033:A:1.
// The enemies of The Battle for the Beacon that engage a random player (Wild Ravager), the enemy "engaged next" that cannot take damage and goes back to the staging area after its attack (Surprise Attack), and the copies Dunland Chieftain discards.
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { nextUint } from "../../core/seed.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, livingSeats } from "../../core/state.ts";
import { printedOf, type PrintedCard } from "../../core/printed.ts";
import { destroyCard } from "../../core/destroy.ts";
import { discardFromHand } from "../../core/zones.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { engageEnemy, engageWith } from "../../quest/quest.ts";
import { engagementBarred } from "../quest/engage.ts";

/** EngageRandomPlayer: the source enemy engages a player the game's seed chooses among the seats still in the game (the only one with one player), with no engagement check; an enemy already engaged with another player moves to that player (300034:A:1). */
export function engageRandomPlayer(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const enemy = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  const seats = livingSeats(state);
  if (!enemy || seats.length === 0) return state;
  const seat = seats[nextUint(state.seed, state.seedCursor) % seats.length] ?? seats[0] ?? 0;
  const drawn = { ...state, seedCursor: state.seedCursor + 1 };
  if (enemy.zone === "engaged") return enemy.controller === seat || flagged(drawn, enemy.id, "cannotBeEngaged") || engagementBarred(drawn, enemy.id, seat, "engage") ? drawn : engageWith(drawn, seat, enemy.id, steps);
  return engageEnemy(drawn, seat, enemy.id, steps);
}

/** MarkNextEngaged: the table notes that the next enemy to be engaged this round, by any means, cannot take damage until the end of the round and returns to the staging area after its attack (300037:A:2). The mark lapses with the round. */
export function markNextEngaged(state: ScenarioState, focus: Focus): ScenarioState {
  return { ...state, modifiers: [...state.modifiers, { instanceId: "table", sourceId: focus.sourceId ?? "table", stat: "nextEngagedMarked", amount: 1, until: "endOfRound" }] };
}

/** The engagement that spends the mark: the enemy takes the two effects and the table keeps no mark. Any other event, and any game with no mark, changes nothing. */
export function spendEngagedMark(state: ScenarioState, event: GameEvent): ScenarioState {
  if (event.trigger !== "engaged" || event.subject == null || !flagged(state, "table", "nextEngagedMarked")) return state;
  const kept = state.modifiers.filter((modifier) => !(modifier.instanceId === "table" && modifier.stat === "nextEngagedMarked"));
  const mark = { sourceId: "table", amount: 1, until: "endOfRound" } as const;
  return { ...state, modifiers: [...kept, { ...mark, instanceId: event.subject, stat: "cannotTakeDamage" }, { ...mark, instanceId: event.subject, stat: "returnsAfterAttack" }] };
}

/** The end of the attack of an enemy that holds `returnsAfterAttack`: it returns to the staging area, once (the attack was made first). */
export function returnAfterAttack(state: ScenarioState, event: GameEvent, steps: EngineStep[]): ScenarioState {
  if (event.trigger !== "attackResolved" || event.cardId == null || !flagged(state, event.cardId, "returnsAfterAttack")) return state;
  const cleared: ScenarioState = { ...state, modifiers: state.modifiers.filter((modifier) => !(modifier.instanceId === event.cardId && modifier.stat === "returnsAfterAttack")) };
  return pushEffectFrame(cleared, { frame: "forced", sourceId: event.cardId, actor: event.seat ?? state.firstPlayer, peril: false, effectId: `${state.cards[event.cardId]?.code ?? "enemy"}:returns`, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }], cancel: null, blockCancel: null, cause: ruleCause("rr.engaged") }, steps);
}

const isCopy = (card: PrintedCard, original: PrintedCard): boolean => card.name === original.name && card.type === original.type;

/** DiscardHeldCopies: each other copy of the card the effect last picked (the card DiscardRandomFromHand remembered) that lies in the actor's hand or in play under their control is discarded (300033:A:1). A copy has the title and the card type of the picked card, so a hero is never the copy of an ally of its title (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Readings). Nothing happens with no card picked. */
export function discardHeldCopies(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const picked = state.cards[lastPicked(state)];
  if (!picked) return state;
  const original = printedOf(ctx.cards, picked.code);
  let next = state;
  for (const card of Object.values(state.cards)) {
    if (card.id === picked.id || (card.controller !== focus.seat && card.owner !== focus.seat) || !isCopy(printedOf(ctx.cards, card.code), original)) continue;
    if (card.zone === "hand") next = discardFromHand(next, card.id, focus.seat);
    else if (inPlay(card.zone) && card.controller === focus.seat) next = destroyCard(next, card.id, ctx.cards, steps);
  }
  return next;
}
