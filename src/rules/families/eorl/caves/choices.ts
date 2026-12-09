// Rules: rr.reveal, rr.the-word-choose, rr.cost (data/rules/entries.json); ledger lines 304137:A:2, 304138:A:1, 304130:A:1, 304139:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The twelve caves).
// The caves' lines that ask the player for a name or a card: Locked Door's named type and sphere, Secret Passage's chosen treachery, Fork's discard until an enemy.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { nextUint } from "../../../core/seed.ts";
import { type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { startReveal } from "../../../windows/frames.ts";
import { askTarget } from "../../../windows/choices.ts";
import { moveEncounter, pushPicked } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { searchThisCave } from "./search.ts";

const TYPES = ["ally", "attachment", "event"] as const;
const SPHERES = ["leadership", "tactics", "spirit", "lore", "neutral"] as const;

/**
 * NameAndDiscardMatch (304137:A:2): the actor names a card type, then a sphere, then 1 card is discarded at random from their hand; when it has the type and the sphere named, the cave is searched (the discarded card is picked, then the clue the search picks).
 * An empty hand discards nothing and searches nothing. The two names are asked one at a time and kept in the instruction.
 */
export function nameAndDiscardMatch(state: ScenarioState, instruction: InstructionOf<"NameAndDiscardMatch">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const hand = state.seats[focus.seat]?.hand ?? [];
  if (hand.length === 0) return state;
  const ask = (named: { type?: string; sphere?: string }, options: readonly string[]): ScenarioState =>
    askTarget(state, { instruction: { ...instruction, ...named } as never, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("rr.the-word-choose")) }, options);
  const type = instruction.type ?? (focus.chosen && (TYPES as readonly string[]).includes(focus.chosen) ? focus.chosen : undefined);
  if (!type) return ask({}, TYPES);
  const sphere = instruction.sphere ?? (instruction.type && focus.chosen && (SPHERES as readonly string[]).includes(focus.chosen) ? focus.chosen : undefined);
  if (!sphere) return ask({ type }, SPHERES);
  const roll = nextUint(state.seed, state.seedCursor) % hand.length;
  const id = hand[roll] ?? "";
  const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
  const discarded = pushPicked({ ...moveCard({ ...state, seedCursor: state.seedCursor + 1 }, id, { zone: "discard", seat: focus.seat }) }, id);
  return printed.type === type && (printed.sphere ?? "neutral") === sphere ? searchThisCave(discarded, focus, ctx, steps) : discarded;
}

/** RevealChosenTreachery (304138:A:1): the actor chooses a treachery in the encounter discard pile and reveals it; none, nothing. */
export function revealChosenTreachery(state: ScenarioState, instruction: InstructionOf<"RevealChosenTreachery">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = state.encounterDiscard.filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "treachery");
  const [only] = options;
  if (!only) return state;
  const pick = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? only : undefined;
  if (!pick) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("rr.reveal")) }, options);
  return startReveal(state, focus.seat, ctx, steps, pick, undefined, undefined, true);
}

/** DiscardUntilEngage (304130:A:1): cards are discarded from the top of the encounter deck until an enemy is discarded, and that enemy engages the actor; with no enemy left, all are discarded and nobody engages. */
export function discardUntilEngage(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  for (const id of state.encounterDeck) {
    const printed = printedOf(ctx.cards, state.cards[id]?.code ?? "");
    next = moveCard(next, id, { zone: "encounterDiscard" });
    if (printed.type === "enemy") return moveEncounter(next, id, "engaged", focus.seat, ctx, steps);
  }
  return next;
}
