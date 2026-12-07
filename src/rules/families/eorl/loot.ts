// Rules: alep.loot-piles, alep.errata.lootpiles (data/rules/entries.json).
// What the records do with a loot pile (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md, Loot piles): AddToLootPile puts the actor's deck top, the card an event is about or the picked card under the pile's holder, MoveLoot sends pile cards to their owners (the seat
// they came from) and PlayFromLoot lets the owner discard a pile card or play it for no cost. A card in a pile is faceup, in no player's control, and not in play; a card in play leaves play first, as for any discard, so its attachments are discarded and its leaving is heard.
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import { destroyCard } from "../../core/destroy.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { moveCard, stackUnder } from "../../core/zones.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import { frameScope, refCard, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectData, pushPicked } from "../encounter/moves.ts";
import { lootPile } from "./looter.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** The seat a pile card goes back to: the seat it came from. */
const ownerOf = (state: ScenarioState, id: string): number => state.cards[id]?.owner ?? state.cards[id]?.controller ?? 0;

/** Puts one card under the holder's pile. A card in play leaves play first (destroyCard: attachments discarded, the leaving heard); a card in a hand, a deck or a discard pile is taken from there. */
export function intoPile(state: ScenarioState, id: string, hostId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card || id === hostId || card.zone === "under" && card.host === hostId) return state;
  const owner = ownerOf(state, id);
  const left = inPlay(card.zone) ? destroyCard(state, id, ctx.cards, steps) : state;
  return stackUnder(left, id, hostId, { face: "up", controller: null, owner, loot: true });
}

/** AddToLootPile: the cards go to the pile of the card `to` names (the source by default). */
export function addToLootPile(state: ScenarioState, instruction: Verb<"AddToLootPile">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const hostId = refCard(state, instruction.to ?? "self", scope);
  if (!hostId || !state.cards[hostId]) return state;
  if (instruction.from === "deckTop") {
    const amount = instruction.amount == null ? 1 : resolveAmount(state, instruction.amount, scope, ctx);
    let next = state;
    for (const id of (state.seats[focus.seat]?.deck ?? []).slice(0, amount)) next = intoPile(next, id, hostId, ctx, steps);
    return next;
  }
  const id = instruction.from === "subject" ? refCard(state, "subject", scope) : refCard(state, "picked", scope);
  return id ? intoPile(state, id, hostId, ctx, steps) : state;
}

/** One pile card to its owner's hand or discard pile. The card is a card of the game again: its printed text is back (it is out of the pile). */
export function leavePile(state: ScenarioState, id: string, to: "hand" | "discard"): ScenarioState {
  const card = state.cards[id];
  if (!card || card.loot !== true) return state;
  const moved = moveCard(state, id, { zone: to, seat: ownerOf(state, id) });
  return updateCard(moved, id, { loot: undefined, stackedAt: undefined, host: null, face: "up" });
}

/** MoveLoot: the picked pile card, or the whole pile of the card `of` names, goes to its owner's hand or discard pile. */
export function moveLoot(state: ScenarioState, instruction: Verb<"MoveLoot">, focus: Focus): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const ids = instruction.which === "picked" ? [refCard(state, "picked", scope)] : (() => {
    const holder = refCard(state, instruction.of ?? "self", scope);
    return holder ? lootPile(state, holder) : [];
  })();
  let next = state;
  for (const id of ids) if (id) next = leavePile(next, id, instruction.to);
  return next;
}

const PLAY_PICK = { type: "card", control: "you", from: "discard", top: 1 } as const;

/** PlayFromLoot: the picked pile card goes to its owner's discard pile, and its owner chooses there: leave it discarded, or play it for no cost (a card that cannot be played stays discarded). */
export function playFromLoot(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const picked = refCard(state, "picked", frameScope(state, focus.seat, focus.sourceId));
  const card = picked ? state.cards[picked] : undefined;
  if (!picked || !card || card.loot !== true) return state;
  const owner = ownerOf(state, picked);
  const discarded = leavePile(state, picked, "discard");
  const choose: Instruction = { verb: "Choose", who: "actor", options: [{ id: "discard", instructions: [] }, { id: "play", instructions: [{ verb: "PlayFrom", pick: PLAY_PICK, free: true }] }] };
  // The frame carries the record that asked (the quest card's action), so the log names that card, not the pile card; the picked card is the one the words name.
  const effectId = effectData(state)?.effectId ?? `${card.code}:loot`;
  return pushPicked(pushEffectFrame(discarded, { frame: "forced", sourceId: focus.sourceId ?? picked, actor: owner, peril: false, effectId, instructions: [choose], cancel: null, blockCancel: null, cause: ruleCause("alep.loot-piles") }, steps), picked);
}
