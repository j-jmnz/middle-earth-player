// Rules: rr.shadow-effects, alep.faq-501014, rr.reveal (data/rules/entries.json); ledger lines 501012:A:1, 501014:A:2, 501014:B:2, 501014:B:3, 501015:A:2, 501018:A:2 to 501026:A:2, 501045:A:2 to 501048:A:2. The Nazgûl of The Nine are Abroad: a shadow effect triggered outside an attack, the
// bottommost location of the discard pile revealed, and Chief of the Nine attached to the Nazgûl enemy stage 1B placed last (the Witch-king).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { livingSeats, updateCard } from "../../../core/state.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import { attachSelf } from "../../../interpret/effect-targeted.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { startReveal } from "../../../windows/frames.ts";
import { effectsOf } from "../../../windows/listen.ts";
import type { Focus } from "../../index.ts";

export const CHIEF_OF_THE_NINE = "501013";

/** The Nazgûl enemy that carries Chief of the Nine, the Witch-king, or null before stage 2A attaches it. */
export function witchKingOf(state: ScenarioState): string | null {
  return Object.values(state.cards).find((card) => card.code === CHIEF_OF_THE_NINE && card.zone === "attached")?.host ?? null;
}

/**
 * ResolveShadowEffect: the shadow effect of the card resolves in a frame for each player named as the defending player, with no attack in progress (an instruction that names the attacking enemy does nothing). A card with no shadow effect resolves nothing.
 * `by: eachPlayer` resolves it for the players in player order, the first player first.
 */
export function resolveShadowEffect(state: ScenarioState, instruction: InstructionOf<"ResolveShadowEffect">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const id = instruction.of === "witchKing" ? witchKingOf(state) : refCard(state, instruction.of, scope);
  const code = id ? state.cards[id]?.code : undefined;
  const effects = code ? effectsOf(ctx, code).filter((effect) => effect.timing === "shadow") : [];
  if (!id || effects.length === 0) return state;
  const seats = instruction.by === "actor" ? [focus.seat] : instruction.by === "firstPlayer" ? [state.firstPlayer] : livingSeats(state).slice().sort((a, b) => ((a - state.firstPlayer + state.seatCount) % state.seatCount) - ((b - state.firstPlayer + state.seatCount) % state.seatCount));
  // The frames stack: the last one pushed resolves first, so the first seat is pushed last.
  return [...seats].reverse().reduce((next, seat) => pushCardEffects(next, "ResolveEffect", id, seat, false, effects, ctx, steps), state);
}

/** RevealBottomOfDiscard: the lowest card of the type in the encounter discard pile (the first put there) is revealed by the actor in full. */
export function revealBottomOfDiscard(state: ScenarioState, instruction: InstructionOf<"RevealBottomOfDiscard">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = state.encounterDiscard.find((entry) => printedOf(ctx.cards, state.cards[entry]?.code ?? "").type === instruction.type);
  return id && !state.seats[focus.seat]?.eliminated ? startReveal(state, focus.seat, ctx, steps, id, { fromDiscard: true }) : state;
}

/** AttachSetAsideToLastNazgul: the set-aside card with the code attaches to the Nazgûl enemy that entered play last, still in play (the sweep notes them in `regions.nazgul`; a Nazgûl in play the list lacks is the last of the staging area, then of the engaged enemies). With no Nazgûl in play nothing attaches. */
export function attachSetAsideToLastNazgul(state: ScenarioState, instruction: InstructionOf<"AttachSetAsideToLastNazgul">, ctx: ReduceContext): ScenarioState {
  const live = (id: string): boolean => state.cards[id] != null && (state.cards[id].zone === "staging" || state.cards[id].zone === "engaged");
  const nazgul = (id: string): boolean => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Nazgûl");
  const host = [...(state.regions?.nazgul ?? [])].reverse().find(live) ?? [...state.staging, ...Object.values(state.cards).filter((card) => card.zone === "engaged").map((card) => card.id)].filter((id) => live(id) && nazgul(id)).pop();
  const copy = state.setAside.find((id) => state.cards[id]?.code === instruction.code);
  return host && copy ? updateCard(attachSelf(state, copy, host, ctx), copy, { controller: null }) : state;
}
