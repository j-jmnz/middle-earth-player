// Rules: rr.search (data/rules/entries.json).
//
// A search of a player's deck resolves with a step of its own, found or not: the seat, the source card, how far it looked,
// the cards it saw and the cards it took. It is what the last move's line and the Log tell (the table's words for it). A
// search that waits for an answer first (which card, which kind of card) has shown the deck already, so it pushes a
// `searching` step then, which tells nothing. Either step keeps Undo from taking back the look (engine/undo.ts). The search
// starts where the record first needs a card of the deck: a Pick, an Each or a PlayFrom from it, the `when` that skips such
// a Pick with nothing to pick, or a Choose whose options search it and require a card of it. A pick that says `noSearch` is
// none: its printed line looks at or reveals cards without searching them. Several picks of one Repeat are one search, told
// when the deck is shuffled (Fulfil Your Oath, 309049:B:1).
import type { Condition, Instruction, PickSpec } from "../../../catalog/boundary.ts";

import { currentCause, inCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { Cause } from "../../core/cause.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { traitsOf } from "../misc/traits.ts";
import { patchTop, topFrame } from "../../windows/windows.ts";
import { deckBarred, deckPool } from "../uncharted/pick.ts";

// The fields of a filter that the words of an empty search can name (a Trait, a card type). With any other field the cards
// named could be in the deck and not fit, so the words say less.
const NAMED_FIELDS: ReadonlySet<string> = new Set(["type", "control", "from", "top", "cardType", "trait", "traits"]);

function wantedOf(spec: PickSpec): { traits: readonly string[]; type?: string } | null {
  if (Object.keys(spec).some((key) => !NAMED_FIELDS.has(key))) return null;
  const traits = spec.trait ? [spec.trait] : (spec.traits ?? []);
  const type = spec.cardType ?? (spec.type === "card" ? undefined : spec.type);
  return { traits, ...(type ? { type } : {}) };
}

// "The top X cards": the printed number, or the Traits the source's host has now (306188:A:2); absent for the whole deck.
function topOf(state: ScenarioState, spec: PickSpec, sourceId: string | null, ctx: ReduceContext): number | undefined {
  if (spec.topTraits !== true) return spec.top;
  const host = sourceId ? state.cards[sourceId]?.host : null;
  return host == null ? 0 : traitsOf(state, host, ctx).length;
}

export type Searched = {
  spec: PickSpec;
  seat: number;
  sourceId: string | null;
  taken: readonly string[];
  // Whether any card of those seen fits, taken or not.
  matched: boolean;
  // A limit the filter does not hold (a total cost): the empty search cannot name what it looked for.
  limited?: boolean;
  // `taken` holds the cards found, each of them chosen or left after the search (an Each with no `upTo`).
  offered?: boolean;
};

/** A search under way or done, as its step tells it. */
export type FoundSearch = Omit<Extract<EngineStep, { kind: "search" }>, "kind" | "cause">;

/** Whether a pick searches a deck. */
export const isSearch = (spec: PickSpec): boolean => spec.from === "deck" && spec.looked !== true && spec.noSearch !== true;

/** The search has shown the deck and waits for an answer. */
export function noteSearching(spec: PickSpec, seat: number, sourceId: string | null, steps: EngineStep[]): void {
  if (isSearch(spec)) steps.push({ kind: "searching", seat, sourceId, cause: currentCause(steps, UNATTRIBUTED) });
}

// The picks of one Repeat so far, with the next one. The first pick's look holds the deck as it was.
function together(first: FoundSearch, next: FoundSearch): FoundSearch {
  const { wanted, ...found } = first;
  const matched = first.matched || next.matched;
  return { ...found, taken: [...first.taken, ...next.taken], matched, ...(wanted && !matched ? { wanted } : {}) };
}

/** Tells the search, when the pick is one. Called before the cards move. */
export function noteSearch(state: ScenarioState, { spec, seat, sourceId, taken, matched, limited, offered }: Searched, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // "Cannot be searched" (deckBarred) stops the search itself: there is nothing to tell.
  if (!isSearch(spec) || (spec.bottom == null && deckBarred(state, seat))) return state;
  const top = topOf(state, spec, sourceId, ctx);
  const seen = deckPool(state, seat, spec).slice(0, top ?? Number.MAX_SAFE_INTEGER);
  // "The top X cards" with X 0 looks at nothing of a deck that has cards.
  if (top === 0 && (state.seats[seat]?.deck.length ?? 0) > 0) return state;
  const wanted = matched || limited ? null : wantedOf(spec);
  const found: FoundSearch = { seat, sourceId, ...(top != null ? { top } : {}), seen: [...seen], taken: [...taken], matched, ...(wanted ? { wanted } : {}), ...(offered ? { offered: true as const } : {}) };
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect" || !data.gathered) {
    steps.push({ kind: "search", ...found, cause: currentCause(steps, UNATTRIBUTED) });
    return state;
  }
  noteSearching(spec, seat, sourceId, steps);
  return patchTop(state, { data: { ...data, gathered: { search: data.gathered.search ? together(data.gathered.search, found) : found } } });
}

// The deck an instruction of its own searches: a Pick, an Each or a PlayFrom from it. A condition that asks for a card of a
// deck is no search by itself ("discard the top card", 22098:A:2).
function searchPickOf(instruction: Instruction): PickSpec | null {
  if (instruction.verb !== "Pick" && instruction.verb !== "Each" && instruction.verb !== "PlayFrom") return null;
  return isSearch(instruction.pick) ? instruction.pick : null;
}

/** Whether any of the instructions, or of their options, searches a deck. */
export function searchesDeck(instructions: readonly Instruction[]): boolean {
  return instructions.some((instruction) => searchPickOf(instruction) != null || (instruction.verb === "Choose" && instruction.options.some((option) => searchesDeck(option.instructions))));
}

/** The end of a gathered search: its one step, pushed as the deck is shuffled. */
export function flushSearch(state: ScenarioState, steps: EngineStep[], cause?: Cause): ScenarioState {
  const data = topFrame(state)?.data;
  if (data?.kind !== "effect" || !data.gathered?.search) return state;
  steps.push({ kind: "search", ...data.gathered.search, cause: cause ?? currentCause(steps, UNATTRIBUTED) });
  return patchTop(state, { data: { ...data, gathered: {} } });
}

/** The search an instruction is skipped for, when its `when` is that there is nothing to pick (303074:A:1). */
export function skippedSearch(instruction: Instruction): PickSpec | null {
  const spec = searchPickOf(instruction);
  const when: Condition | undefined = "when" in instruction ? instruction.when : undefined;
  return spec && when?.kind === "canPick" && isSearch(when.pick) ? spec : null;
}

type ChooseInstruction = Extract<Instruction, { verb: "Choose" }>;

// The options of a Choose that search a deck and require a card of it, each with the pick it requires.
function needsOfDeck(instruction: ChooseInstruction): { id: string; pick: PickSpec }[] {
  return instruction.options.flatMap((option) =>
    option.requires?.kind === "canPick" && isSearch(option.requires.pick) && option.instructions.some((entry) => searchPickOf(entry) != null) ? [{ id: option.id, pick: option.requires.pick }] : [],
  );
}

export type Offered = { instruction: ChooseInstruction; legal: readonly string[]; seat: number; sourceId: string | null; canFind: (pick: PickSpec) => boolean };

/** A Choose is offered: where an option searches the deck for a card it requires, the search starts here. With no card for
 * any of them, and no other option that does something, it is over and found nothing. While another option finds the card
 * elsewhere (Spyglass in the hand, 11203:A:5), an empty search is not told. */
export function noteSearchOffer(state: ScenarioState, { instruction, legal, seat, sourceId, canFind }: Offered, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const needs = needsOfDeck(instruction);
  const first = needs[0];
  if (!first) return state;
  const spec = first.pick;
  if (needs.some((need) => legal.includes(need.id))) {
    const data = topFrame(state)?.data;
    if (data?.kind === "effect" && data.gathered) return noteSearch(state, { spec, seat, sourceId, taken: [], matched: true }, ctx, steps);
    if (legal.length > 1) noteSearching(spec, seat, sourceId, steps);
    return state;
  }
  const elsewhere = instruction.options.some((option) => legal.includes(option.id) && option.instructions.length > 0);
  if (elsewhere || needs.some((need) => canFind(need.pick))) return state;
  return noteSearch(state, { spec, seat, sourceId, taken: [], matched: false, limited: needs.length > 1 }, ctx, steps);
}

/** A Choose between two searches or more ("a side quest or Spell card", 308007:A:2) answered with none of them, while one
 * could have found a card: the search is over with no card taken. */
export function noteSearchAnswer(state: ScenarioState, optionId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const frame = topFrame(state);
  const wait = frame?.data.kind === "effect" ? frame.data.wait : null;
  if (state.window?.kind !== "choose" || !wait || wait.kind === "cancel" || wait.kind === "target" || wait.item.instruction.verb !== "Choose") return state;
  const needs = needsOfDeck(wait.item.instruction);
  const offered = state.window.options;
  const first = needs[0];
  if (!first || needs.length < 2 || needs.some((need) => need.id === optionId) || !needs.some((need) => offered.includes(need.id))) return state;
  return inCause(steps, wait.item.cause, () => noteSearch(state, { spec: first.pick, seat: wait.item.seat, sourceId: frame?.cardId ?? null, taken: [], matched: true }, ctx, steps));
}
