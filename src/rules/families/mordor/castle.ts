// Rules: rr.damage, rr.setup, rr.the-word-choose, rr.first-player, emce.side-quests-in-play (data/rules/entries.json); ledger lines 22157:A:1, 22159:A:1, 22159:B:2 (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings).
// What The Fortress of Nurn reads of the decks and the characters: the deck limit of the Setup, the damage of The Dark Lord's Reach with the attachment it takes from each character it hurt, and the question of the current quest without the main quest.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { destroyCard, placeDamage } from "../../core/keywords.ts";
import { shuffleIds } from "../../core/seed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, livingSeats } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { holds } from "../../interpret/conditions.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData } from "../encounter/moves.ts";
import { queueFront } from "../play/refs.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** LimitDeckSize: a deck (the cards in the deck and the hand) over `max` cards is brought down to it by discarding cards from the top of the deck (or removing them from the game with `outOfGame`), as TrimDeck trims a deck; a smaller one is left as it is. */
export function limitDeckSize(state: ScenarioState, instruction: Verb<"LimitDeckSize">, focus: Focus): ScenarioState {
  const seat = state.seats[focus.seat];
  if (!seat || seat.eliminated) return state;
  const over = seat.deck.length + seat.hand.length - instruction.max;
  if (over <= 0) return state;
  // `outOfGame`: the cards leave the game (Deadmen's Dike Nightmare, 903919:A:2) and no discard pile reads them.
  const gone = instruction.outOfGame === true;
  return seat.deck.slice(0, over).reduce((next, id) => moveCard(next, id, gone ? { zone: "removed" } : { zone: "discard", seat: focus.seat }), state);
}

/**
 * ShuffleStagedCodes: the cards of the staging area that hold one of the codes keep their places and exchange their codes by a seeded shuffle, so the order of the staging area and of the cards' ids never tells which card is which
 * (the four Storm the Castle copies share an A side and differ on the B side; vom.storm-the-castle says they are random).
 */
export function shuffleStagedCodes(state: ScenarioState, instruction: Verb<"ShuffleStagedCodes">): ScenarioState {
  const ids = state.staging.filter((id) => instruction.codes.includes(state.cards[id]?.code ?? ""));
  const shuffled = shuffleIds(ids.map((id) => state.cards[id]?.code ?? ""), state.seed, state.seedCursor);
  const cards = { ...state.cards };
  ids.forEach((id, at) => {
    const card = state.cards[id];
    const code = shuffled.ids[at];
    if (card && code != null) cards[id] = { ...card, code };
  });
  return { ...state, cards, seedCursor: shuffled.cursor };
}

/**
 * DamageExhaustedDiscardAttachment: `amount` damage on each exhausted character in play (read once), then the first player discards one attachment of his choice from each character that took damage and is still in play, a character at a time.
 * The first call deals the damage and queues the discards as this instruction with `left` (the characters still to lose an attachment).
 */
export function damageExhaustedDiscardAttachment(state: ScenarioState, instruction: Verb<"DamageExhaustedDiscardAttachment">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cause = currentCause(steps, UNATTRIBUTED);
  if (instruction.left == null) {
    const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
    if (amount <= 0) return state;
    const targets = pickCandidates(state, instruction.pick ?? { type: "character", control: "any", state: "exhausted" }, focus.seat, [], focus.sourceId, ctx);
    const dealt = targets.reduce((next, id) => placeDamage(next, id, amount, ctx.cards, steps, "framework", cause), state);
    const hurt = targets.filter((id) => (dealt.cards[id]?.damage ?? 0) > (state.cards[id]?.damage ?? 0));
    // `discardWhen` is read when the damage is done: the attachments come off only while it holds.
    const discards = instruction.discardWhen == null || holds(dealt, instruction.discardWhen, { actor: focus.seat, sourceId: focus.sourceId, returned: 0 }, ctx);
    return hurt.length === 0 || !discards ? dealt : queueFront(dealt, [{ instruction: { ...instruction, left: hurt }, seat: state.firstPlayer, chosen: null, cause }]);
  }
  const [id, ...rest] = instruction.left;
  const more = (next: ScenarioState): ScenarioState => (rest.length === 0 ? next : queueFront(next, [{ instruction: { ...instruction, left: rest }, seat: focus.seat, chosen: null, cause }]));
  const host = id == null ? undefined : state.cards[id];
  const options = host && inPlay(host.zone) ? (host.attachments ?? []).filter((attached) => state.cards[attached] != null) : [];
  if (options.length === 0) return more(state);
  const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause }, options) : more(state);
  return more(destroyCard(state, chosen, ctx.cards, steps));
}

/** Whether the first player's choice of the current quest offers the main quest: it does not while the table holds `mainNotChoosable` (22159:B:2). */
export function mordorMainChoosable(state: ScenarioState): boolean {
  return !flagged(state, "table", "mainNotChoosable");
}

/**
 * "If the players cannot pay the Travel cost, then they cannot travel to that location" (rr.travel): the Travel line of Fortress Walls (22153:A:2) puts a card from each hand under a Castle side quest,
 * so a player with no card in hand, or no Castle side quest in play, leaves the players unable to travel there (the exhausting of Guard Tower, 22154:A:2, is the uncharted family's).
 */
export function castleTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  const seats = livingSeats(state);
  if (instruction.verb !== "ForEachPlayer" || !instruction.instructions.some((inner) => inner.verb === "PlaceUnderPicked")) return false;
  const castle = { type: "card", control: "any", cardType: "encounter-side-quest", trait: "Castle", staging: true } as const;
  return seats.some((seat) => (state.seats[seat]?.hand.length ?? 0) === 0 || pickCandidates(state, castle, seat, [], locationId, ctx).length === 0);
}
