// Rules: rr.play-and-put-into-play (data/rules/entries.json); ledger line 503022:A:1. Two by Two: "Each player cannot play or put into play more than 2 cards during each planning phase." A card played is an entry of `state.played`; a card put into play by an effect is noted by the settle sweep
// (`hobbit.puts`), which sees the cards that entered play since its last pass. A card that lies in no game of another scenario reads nothing here: both functions stop at `state.hobbit`.
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay } from "../../../core/state.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { reshuffleDiscard } from "../../../interpret/verbs.ts";
import { LONGING } from "./boons.ts";

const TWO_BY_TWO = "503022";
const MOST = 2;

const twoByTwoIn = (state: ScenarioState): boolean => Object.values(state.cards).some((card) => card.code === TWO_BY_TWO && inPlay(card.zone));

/** The cards the seat has played or put into play in this round's Planning phase. */
function enteredBy(state: ScenarioState, seat: number): number {
  const played = (state.played ?? []).filter((entry) => entry.round === state.round && entry.seat === seat && entry.phase == null).length;
  return played + (state.hobbit?.puts ?? []).filter((entry) => entry.round === state.round && entry.seat === seat).length;
}

/** The settle sweep: a card that entered play in the Planning phase and was not played is noted for its controller, while Two by Two is in play. */
export function notePuts(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const hobbit = state.hobbit;
  if (hobbit == null || !twoByTwoIn(state)) return state;
  const mark = hobbit.putMark ?? state.clock;
  if (state.phase !== "Planning") return hobbit.putMark === state.clock ? state : { ...state, hobbit: { ...hobbit, putMark: state.clock } };
  const known = new Set([...(state.played ?? []).map((entry) => entry.id), ...(hobbit.puts ?? []).map((entry) => entry.id)]);
  const entered = Object.values(state.cards).filter((card) => {
    if (card.enteredPlay <= mark || card.controller == null || card.asAttachment != null || card.code === LONGING || known.has(card.id) || !inPlay(card.zone)) return false;
    return ["hero", "ally", "attachment"].includes(printedOf(ctx.cards, card.code).type);
  });
  if (entered.length === 0 && hobbit.putMark === state.clock) return state;
  const puts = [...(hobbit.puts ?? []).filter((entry) => entry.round === state.round), ...entered.map((card) => ({ round: state.round, seat: card.controller ?? 0, id: card.id }))];
  return { ...state, hobbit: { ...hobbit, puts, putMark: state.clock } };
}

/** The play hook: in the Planning phase a seat that has played or put into play 2 cards plays and puts no more (503022:A:1). */
export function twoByTwoBars(state: ScenarioState, cardId: string, seat: number): boolean {
  const card = state.cards[cardId];
  return state.hobbit != null && card != null && !inPlay(card.zone) && state.phase === "Planning" && twoByTwoIn(state) && enteredBy(state, seat) >= MOST;
}

/** The words for a refused play (the playReason hook). */
export function twoByTwoRefusal(state: ScenarioState, cardId: string): string | null {
  return twoByTwoBars(state, cardId, state.activeSeat) ? "Two by Two: each player can play or put into play only 2 cards per planning phase." : null;
}

const TERMS = "503025";

/** The settle sweep (503025:A:2): while Terms is in play and the encounter deck is empty during the combat phase, the encounter discard pile is shuffled into it (the running-out rule of the quest phase, rr.running-out-of-cards, held in the combat phase too). */
export function termsReshuffle(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  if (state.hobbit == null || state.phase !== "Combat" || state.encounterDeck.length > 0 || state.encounterDiscard.length === 0) return state;
  if (!Object.values(state.cards).some((card) => card.code === TERMS && inPlay(card.zone))) return state;
  return reshuffleDiscard(state, steps, "rr.running-out-of-cards");
}
