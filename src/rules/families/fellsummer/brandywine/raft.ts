// Rules: rr.restricted, rr.character-cards (data/rules/entries.json); ledger lines 310085:A:1 to A:3, 310086:B:1, 310087:A:2, 310108:A:1.
// Makeshift Raft: its resource tokens are the most characters, Item cards and Mount cards its player may have in play. A card that would pass the limit cannot enter play; a player over it discards down to it at once (the settle sweep announces `brandywineOverRaft`,
// which the Raft's own record answers). While Sarn Ford is in play a removal of tokens is damage instead (`brandywineRaftDamage`, which Sarn Ford's record answers).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { isCharacterType, type PrintedCard, printedOf } from "../../../core/printed.ts";
import { flagged, inPlay, livingSeats, type ScenarioState, updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import type { Focus, PlayHow } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { isDrogo } from "./river.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { queueEvent } from "../../../windows/queue.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The Raft objective the seat controls in play, or null. */
export function raftOf(state: ScenarioState, seat: number, cards: Cards): { id: string; code: string; tokens: number } | null {
  for (const card of Object.values(state.cards)) {
    if (card.controller !== seat || !inPlay(card.zone)) continue;
    const printed = printedOf(cards, card.code);
    if (printed.type === "objective" && printed.traits.includes("Raft")) return { id: card.id, code: card.code, tokens: card.resources };
  }
  return null;
}

/** The traits the Raft's limit counts beside characters (its BrandywineRaftLimit record). */
function limitedTraits(ctx: ReduceContext, code: string): readonly string[] {
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "constant") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "BrandywineRaftLimit") return instruction.traits;
  }
  return [];
}

/** Whether the Raft counts the card: a character, or a card with one of its traits (the Raft itself is an objective with neither). */
function countedKind(state: ScenarioState, id: string, traits: readonly string[], ctx: ReduceContext): boolean {
  const code = state.cards[id]?.code ?? "";
  return isCharacterType(printedOf(ctx.cards, code)) || traits.some((trait) => hasTrait(state, id, trait, ctx));
}

/** The seat's Raft with the cards in play under its control that count against it, or null with no Raft. */
export function raftLoad(state: ScenarioState, seat: number, ctx: ReduceContext): { tokens: number; traits: readonly string[]; load: string[] } | null {
  const raft = raftOf(state, seat, ctx.cards);
  if (!raft) return null;
  const traits = limitedTraits(ctx, raft.code);
  const load = Object.values(state.cards).filter((card) => card.controller === seat && inPlay(card.zone) && countedKind(state, card.id, traits, ctx)).map((card) => card.id);
  return { tokens: raft.tokens, traits, load };
}

/** Whether the seat can have one more counted card: true with no Raft. */
export function raftRoom(state: ScenarioState, seat: number, ctx: ReduceContext): boolean {
  const raft = raftLoad(state, seat, ctx);
  return raft == null || raft.load.length < raft.tokens;
}

/** The `play` hook: a counted card cannot be played or put into play by a player whose Raft is full. */
export function raftBars(state: ScenarioState, cardId: string, ctx: ReduceContext, how: PlayHow = {}): boolean {
  const card = state.cards[cardId];
  if (!card) return false;
  const raft = raftLoad(state, how.seat ?? card.controller ?? state.activeSeat, ctx);
  return raft != null && raft.load.length >= raft.tokens && countedKind(state, cardId, raft.traits, ctx);
}

/** The pick `brandywineRaftFodder`: a counted card its controller may discard; Drogo (whose leaving loses the game) only when nothing else is counted. */
export function raftFodder(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const seat = state.cards[id]?.controller;
  const raft = seat == null ? null : raftLoad(state, seat, ctx);
  if (!raft?.load.includes(id)) return false;
  return !isDrogo(state, id) || raft.load.every((other) => isDrogo(state, other));
}

/** The settle sweep: a player with more counted cards than tokens is told to discard one; it runs again until the player is within the limit. */
export function announceOverRaft(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  if (!flagged(state, "table", "brandywineRaftInPlay") || state.stack.length > 0 || (state.pendingEvents ?? []).length > 0) return state;
  for (const seat of livingSeats(state)) {
    const raft = raftLoad(state, seat, ctx);
    if (raft && raft.load.length > raft.tokens) return queueEvent(state, { trigger: "brandywineOverRaft", seat });
  }
  return state;
}

/** BrandywineTakeRafts: a set-aside copy into each player's play area with its tokens. */
export function takeRafts(state: ScenarioState, instruction: InstructionOf<"BrandywineTakeRafts">): ScenarioState {
  let next = state;
  for (const seat of livingSeats(state)) {
    const id = next.setAside.find((candidate) => next.cards[candidate]?.code === instruction.code);
    if (!id) break;
    next = updateCard(moveCard(next, id, { zone: "play", seat }), id, { face: "up", exhausted: false, resources: instruction.tokens });
    next = queueEvent(next, { trigger: "enteredPlay", seat, cardId: id });
  }
  return next;
}

/** `amount` tokens off the seat's Raft, or the damage that replaces the removal at Sarn Ford. Nothing with neither. */
export function removeRaftTokens(state: ScenarioState, seat: number, amount: number, cards: Cards): ScenarioState {
  if (amount <= 0) return state;
  if (flagged(state, "table", "brandywineRaftBecomesDamage")) return queueEvent(state, { trigger: "brandywineRaftDamage", seat, amount });
  const raft = raftOf(state, seat, cards);
  return raft ? updateCard(state, raft.id, { resources: Math.max(0, raft.tokens - amount) }) : state;
}

/** Whether the seat can have `amount` tokens removed in full, or takes it as damage. */
export function canRemoveTokens(state: ScenarioState, seat: number, amount: number, ctx: ReduceContext): boolean {
  return amount <= 0 || flagged(state, "table", "brandywineRaftBecomesDamage") || (raftOf(state, seat, ctx.cards)?.tokens ?? 0) >= amount;
}

/** Removing `amount` tokens takes the seat's Raft to 0 (never at Sarn Ford, where the removal is damage). */
export function raftEmpties(state: ScenarioState, seat: number, amount: number, ctx: ReduceContext): boolean {
  if (amount <= 0 || flagged(state, "table", "brandywineRaftBecomesDamage")) return false;
  const raft = raftOf(state, seat, ctx.cards);
  return raft != null && raft.tokens <= amount;
}

/** The card is Drogo, or the only hero of its controller: discarding or destroying it loses the game or eliminates the player. */
export function leavesAtACost(state: ScenarioState, id: string): boolean {
  const seat = state.cards[id]?.controller;
  return isDrogo(state, id) || (seat != null && state.seats[seat]?.heroes.length === 1 && state.seats[seat]?.heroes[0] === id);
}

/** BrandywineRemoveRaftTokens for the players `who` names. `controller`: the source card's controller, the Raft's own player or the player an enemy is engaged with. */
export function removeRaftTokensVerb(state: ScenarioState, who: "actor" | "eachSeat" | "controller" | undefined, amount: number, focus: Focus, ctx: ReduceContext): ScenarioState {
  const own = focus.sourceId ? state.cards[focus.sourceId]?.controller : null;
  const seats = who === "eachSeat" ? livingSeats(state) : [who === "controller" ? (own ?? focus.seat) : focus.seat];
  return seats.reduce((next, seat) => removeRaftTokens(next, seat, amount, ctx.cards), state);
}
