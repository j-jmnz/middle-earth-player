// Rules: alep.bree-landers-deck, alep.bree-landers-player, alep.previous-player, rr.travel, rr.search, rr.printed (data/rules/entries.json); ledger lines 309052:A:1, 309060:A:2, 309063:A:1, 309064:A:2, 309066:A:1, 309073:A:1
// (docs/scenarios/fell-summer/fangs-in-the-dark.md). The verbs of Fangs in the Dark (src/catalog/families/fellsummer/fangs.ts) past the deal (deal.ts).
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { pileOf, withPile } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import { sideBCode } from "../side-b.ts";
import { flagged, livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { engageWith } from "../../../quest/quest.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { recordsOfFace } from "../../dreamchaser/faces.ts";
import { markPicked } from "../../play/refs.ts";
import { putBreeLanderIntoPlay } from "./deal.ts";
import { decidingSeat } from "../../../core/seats.ts";
import { BREE_OBJECTIVE, WOLFSBANE_JACK } from "./seat.ts";

// The objective's marker (309051:A:1): the Bree-landers count as a player, with a deck to reveal from, while their objective says so.
const objectiveStands = (state: ScenarioState): boolean => Object.values(state.cards).some((card) => card.code === BREE_OBJECTIVE && flagged(state, card.id, "fangsBreeLanders"));

/** The Bree-landers deck can be revealed from (alep.bree-landers-deck: an empty one is ignored). */
export function breeDeckStands(state: ScenarioState): boolean {
  return state.ally != null && objectiveStands(state) && pileOf(state, "breeLandersDeck").length > 0;
}

/** FangsRevealBree: the top card, or the one the first player takes of the top two (the other goes to the bottom), enters play for the Bree-landers. */
export function revealBree(state: ScenarioState, instruction: InstructionOf<"FangsRevealBree">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const deck = pileOf(state, "breeLandersDeck");
  const looked = deck.slice(0, instruction.look);
  if (!breeDeckStands(state) || state.ally == null) return state;
  if (looked.length > 1 && !focus.chosen) return askTarget(state, { instruction, seat: decidingSeat(state, state.ally), chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, looked);
  const chosen = focus.chosen ?? looked[0]!;
  const other = looked.find((id) => id !== chosen);
  const bottomed = other ? withPile(state, "breeLandersDeck", [...deck.filter((id) => id !== other), other]) : state;
  // Its allies and Items are printed as objectives, which the core's put into play does not take (families/play/enter.ts canEnter): the deck's own step, announced as any card that enters play.
  return queueEvent(putBreeLanderIntoPlay(bottomed, chosen), { trigger: "enteredPlay", seat: state.ally, cardId: chosen });
}

/** FangsPickSeat: the player is noted as the last picked, for ActAs. */
export function pickSeat(state: ScenarioState, instruction: InstructionOf<"FangsPickSeat">, focus: Focus, steps: EngineStep[]): ScenarioState {
  if (instruction.which === "breeLanders") return markPicked(state, state.ally == null ? "" : `seat:${state.ally}`);
  const options = livingSeats(state).filter((seat) => (state.seats[seat]?.engaged.length ?? 0) === 0).map((seat) => `seat:${seat}`);
  if (options.length > 1 && !focus.chosen) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return markPicked(state, focus.chosen ?? options[0] ?? "");
}

/** FangsEngagePrevious: the engaged enemies with the trait all engage the living player before the acting one ("previous player": from the active player, alep.previous-player). */
export function engagePrevious(state: ScenarioState, instruction: InstructionOf<"FangsEngagePrevious">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seats = livingSeats(state);
  const at = seats.indexOf(focus.seat);
  const previous = seats.length > 1 && at >= 0 ? seats[(at + seats.length - 1) % seats.length] : undefined;
  if (previous === undefined) return state;
  const moving = seats.filter((seat) => seat !== previous).flatMap((seat) => state.seats[seat]?.engaged ?? []).filter((id) => hasTrait(state, id, instruction.trait, ctx));
  return moving.reduce((next, id) => engageWith(next, previous, id, steps), state);
}

/** FangsTurnOver: the source turns to side B in the staging area and side B's When Revealed effects resolve, in the first player's name. */
export function turnOver(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = focus.sourceId;
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.face === "B") return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  const staged = updateCard(moveCard(state, id, { zone: "staging" }), id, { code: sideBCode(card.code), face: "B", controller: null, progress: 0, exhausted: false, committed: false });
  steps.push({ kind: "flipsOver", cardId: id, cause });
  const turned = staged.cards[id]!;
  const revealed = recordsOfFace(turned, effectsOf(ctx, turned.code)).filter((effect) => effect.timing === "whenRevealed");
  return revealed.length > 0 ? pushCardEffects(staged, "whenRevealed", id, state.firstPlayer, false, revealed, ctx, steps) : staged;
}

/** The Jack in play, when his pool holds at least `amount`. */
export function jackWithResources(state: ScenarioState, amount: number): string | undefined {
  return state.ally == null ? undefined : state.seats[state.ally]?.heroes.find((id) => state.cards[id]?.code === WOLFSBANE_JACK && (state.cards[id]?.resources ?? 0) >= amount);
}

export function spendFromJack(state: ScenarioState, instruction: InstructionOf<"FangsSpendFromJack">): ScenarioState {
  const jack = jackWithResources(state, instruction.amount);
  return jack ? updateCard(state, jack, { resources: (state.cards[jack]?.resources ?? 0) - instruction.amount }) : state;
}

/** FangsSearchHighestAttack: the enemy with the highest printed Attack in the encounter deck and discard pile joins the staging area. */
export function searchHighestAttack(state: ScenarioState, instruction: InstructionOf<"FangsSearchHighestAttack">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const attack = (id: string): number => printedOf(ctx.cards, state.cards[id]?.code ?? "").attack ?? 0;
  const enemies = [...state.encounterDeck, ...state.encounterDiscard].filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy");
  const highest = Math.max(...enemies.map(attack));
  // One of each title: copies of one card are one choice (rr.search).
  const options = [...new Map(enemies.filter((id) => attack(id) === highest).map((id) => [state.cards[id]?.code ?? id, id])).values()];
  if (options.length === 0) return state;
  if (options.length > 1 && !focus.chosen) return askTarget(state, { instruction, seat: decidingSeat(state, focus.seat), chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const id = focus.chosen ?? options[0]!;
  return updateCard(moveCard(state, id, { zone: "staging" }), id, { face: "up", controller: null });
}
