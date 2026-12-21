// Rules: rr.search, rr.unique-cards, alep.the-mirror-of-galadriel-mirror-log (data/rules/entries.json); ledger lines 506078:A:1, 506080:A:1.
// The searches of the Farthing treacheries for an ally: the player's deck, the collection (every deck-legal ally of the card table, as the app tracks none) and the boons not yet earned. The ally chosen enters play under the player's control.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf, type PrintedCard } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { shuffleSeatDeck } from "../../deck/moves.ts";
import { effectData } from "../../encounter/moves.ts";
import type { Focus } from "../../index.ts";
import { candidatesOf, dropCandidates } from "../../misc/collection.ts";
import { canEnter, enterPlay } from "../../play/enter.ts";
import { markPicked } from "../../play/refs.ts";
import { BOON_COPIES, logOf } from "./earn.ts";

const MOST_COPIES = 3;
type Match = InstructionOf<"SearchForAlly">["matches"][number];

const fits = (printed: PrintedCard, matches: readonly Match[]): boolean =>
  printed.type === "ally" || printed.health != null
    ? matches.some((match) => (match.name == null || printed.name === match.name) && (match.trait == null || printed.traits.includes(match.trait)) && (match.maxCost == null || (printed.cost ?? 99) <= match.maxCost) && (match.unique !== true || printed.isUnique === true))
    : false;

// One card of each title: the player chooses an ally, not a copy.
function oneOfEach(state: ScenarioState, ids: readonly string[], ctx: ReduceContext): string[] {
  const seen = new Set<string>();
  return ids.filter((id) => {
    const name = printedOf(ctx.cards, state.cards[id]?.code ?? "").name;
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}

/** The cards the search offers: allies of the deck, the unearned boons that fit and, from the collection, a new card of each ally title that fits and that the player holds fewer than the deck allows. */
function options(state: ScenarioState, instruction: InstructionOf<"SearchForAlly">, focus: Focus, ctx: ReduceContext): { state: ScenarioState; ids: string[] } {
  const seat = focus.seat;
  const mine = state.seats[seat];
  let next = state;
  const ids: string[] = [];
  if (instruction.deck) ids.push(...oneOfEach(state, (mine?.deck ?? []).filter((id) => fits(printedOf(ctx.cards, state.cards[id]?.code ?? ""), instruction.matches)), ctx));
  if (instruction.boons) {
    const earned = new Set(logOf(state, seat));
    ids.push(...oneOfEach(state, state.setAside.filter((id) => BOON_COPIES[state.cards[id]?.code ?? ""] != null && !earned.has(state.cards[id]?.code ?? "") && fits(printedOf(ctx.cards, state.cards[id]?.code ?? ""), instruction.matches)), ctx));
  }
  if (instruction.collection && focus.sourceId) {
    const held = [...(mine?.deck ?? []), ...(mine?.hand ?? []), ...(mine?.discard ?? []), ...(mine?.play ?? []), ...(mine?.heroes ?? [])].map((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").name);
    const titles = new Set(ids.map((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").name));
    const codes = [...ctx.cards.values()]
      .filter((printed) => printed.type === "ally" && printed.sphere != null && printed.cost != null && fits(printed, instruction.matches) && held.filter((name) => name === printed.name).length < Math.min(MOST_COPIES, printed.deckLimit ?? MOST_COPIES) && !titles.has(printed.name))
      .map((printed) => printed.code)
      .sort();
    next = dropCandidates(next, focus.sourceId, null);
    for (const code of codes) {
      const made = spawn(next, code, { zone: "setAside" });
      next = updateCard(made.state, made.id, { collection: focus.sourceId });
      if (canEnter(next, made.id, ctx)) ids.push(made.id);
    }
  }
  return { state: next, ids: ids.filter((id) => canEnter(next, id, ctx)) };
}

/** SearchForAlly: the acting player chooses an ally that fits and puts it into play under their control. A search of the deck shuffles it. With no ally that fits nothing enters play. */
export function searchForAlly(state: ScenarioState, instruction: InstructionOf<"SearchForAlly">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = focus.seat;
  if (!state.seats[seat] || state.seats[seat]?.eliminated) return state;
  // The answer is one of the cards this search offered: a card of the deck, an unearned boon, or a candidate of the collection it made (they stay while the question is open).
  const answered = focus.chosen != null && state.cards[focus.chosen] != null && ((focus.sourceId != null && candidatesOf(state, focus.sourceId).includes(focus.chosen)) || (state.seats[seat]?.deck ?? []).includes(focus.chosen) || state.setAside.includes(focus.chosen));
  const found = answered && focus.chosen != null ? { state, ids: [focus.chosen] } : options(state, instruction, focus, ctx);
  const chosen = answered ? focus.chosen : found.ids.length === 1 ? found.ids[0] : undefined;
  if (chosen == null) {
    if (found.ids.length > 1 && effectData(found.state)) return askTarget(found.state, { instruction, seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, found.ids);
    return instruction.deck ? shuffleSeatDeck(focus.sourceId ? dropCandidates(found.state, focus.sourceId, null) : found.state, seat) : found.state;
  }
  let next = focus.sourceId && candidatesOf(found.state, focus.sourceId).length > 0 ? dropCandidates(found.state, focus.sourceId, chosen) : found.state;
  if (next.cards[chosen]?.zone === "setAside") next = updateCard(next, chosen, { owner: seat, controller: null, face: "up" });
  const entered = markPicked(enterPlay(next, chosen, seat, {}, focus, ctx, steps), chosen);
  return instruction.deck ? shuffleSeatDeck(entered, seat) : entered;
}
