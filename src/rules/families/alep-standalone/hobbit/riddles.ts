// Rules: alep.faq-the-hobbit-riddles-examples (data/rules/entries.json); ledger lines 503003:A:1, 503003:A:2, 503041:A:1. Riddles in the Dark: the seven Riddle cards form the Riddle Deck, and each use of the Planning Action turns the top card over; each player spells its title with the letters of the titles
// of the characters and attachments they exhaust. The letters are counted as a multiset (Example 2 of the FAQ: "Mountain" has two n), accents and case ignored; each letter lacking raises the player's threat by 1.
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pileOf, shufflePile, withPile } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { raiseThreat } from "../../../core/threat-dial.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { lastPickedCard } from "../../play/refs.ts";
import type { Focus } from "../../index.ts";
import type { HobbitState } from "./types.ts";

const RIDDLE_ZONES: ReadonlySet<string> = new Set(["setAside", "encounterDeck", "encounterDiscard", "staging", "stage3Pile"]);

const hobbit = (state: ScenarioState): HobbitState => state.hobbit ?? { riddled: [], poison: {}, barrels: {} };

/** The letters of a title: lower case, accents folded away, nothing but a to z. */
export const lettersOf = (title: string): string => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");

/** The number of letters of `title` that `have` lacks, each letter counted as many times as the title holds it. */
export function missingLetters(title: string, have: string): number {
  const stock = new Map<string, number>();
  for (const letter of lettersOf(have)) stock.set(letter, (stock.get(letter) ?? 0) + 1);
  let missing = 0;
  for (const letter of lettersOf(title)) {
    const held = stock.get(letter) ?? 0;
    if (held > 0) stock.set(letter, held - 1);
    else missing += 1;
  }
  return missing;
}

/** BuildRiddleDeck (503003:A:1): the Riddle cards wherever they lie out of play are shuffled facedown into the Riddle Deck. */
export function buildRiddleDeck(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = withPile(state, "riddleDeck", pileOf(state, "riddleDeck"));
  for (const card of Object.values(state.cards)) {
    if (RIDDLE_ZONES.has(card.zone) && printedOf(ctx.cards, card.code).traits.includes("Riddle")) next = updateCard(moveCard(next, card.id, { zone: "riddleDeck" }), card.id, { face: "down", controller: null });
  }
  return shufflePile(next, "riddleDeck");
}

/** RevealRiddle (503041:A:1): the top card of the Riddle Deck is added to the victory display, and its title is what each player spells. Nothing with an empty deck. */
export function revealRiddle(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const top = pileOf(state, "riddleDeck")[0];
  const card = top == null ? undefined : state.cards[top];
  if (!card) return state;
  const moved = updateCard(moveCard(state, card.id, { zone: "victory" }), card.id, { face: "up" });
  return { ...moved, hobbit: { ...hobbit(moved), riddle: { title: printedOf(ctx.cards, card.code).name, letters: "" } } };
}

/** NoteRiddled: the picked card was exhausted for the riddle; its title's letters join the attempt, and the card is remembered for 503003:A:2. */
export function noteRiddled(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const id = lastPickedCard(state);
  const card = id == null ? undefined : state.cards[id];
  const held = hobbit(state);
  if (!card || !held.riddle) return state;
  const letters = held.riddle.letters + lettersOf(printedOf(ctx.cards, card.code).name);
  return { ...state, hobbit: { ...held, riddle: { ...held.riddle, letters }, riddled: held.riddled.includes(card.id) ? held.riddled : [...held.riddled, card.id] } };
}

/** ScoreRiddle: the acting player raises their threat by 1 for each letter of the title they lack, and the attempt starts again for the next player. */
export function scoreRiddle(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const held = hobbit(state);
  if (!held.riddle) return state;
  const raised = raiseThreat(state, focus.seat, missingLetters(held.riddle.title, held.riddle.letters), steps, currentCause(steps, UNATTRIBUTED));
  return { ...raised, hobbit: { ...hobbit(raised), ...(held.riddle ? { riddle: { title: held.riddle.title, letters: "" } } : {}) } };
}

/** RemoveRiddleDeck (503003:A:2): the Riddle Deck and what is left of it leave the game, and the cards exhausted for the riddles are forgotten. */
export function removeRiddleDeck(state: ScenarioState): ScenarioState {
  let next = state;
  for (const id of pileOf(state, "riddleDeck")) next = moveCard(next, id, { zone: "removed" });
  const { riddleDeck: _gone, ...piles } = next.piles ?? {};
  return { ...next, piles, hobbit: { ...hobbit(next), riddled: [] } };
}

/** The cards exhausted for the riddles that are still exhausted (the pick filter `riddled`). */
export const riddledCards = (state: ScenarioState): readonly string[] => (state.hobbit?.riddled ?? []).filter((id) => state.cards[id]?.exhausted === true);
