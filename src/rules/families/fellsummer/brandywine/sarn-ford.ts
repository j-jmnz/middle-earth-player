// Rules: rr.destroy, rr.in-player-order, rr.running-out-of-cards (data/rules/entries.json); ledger line 310110:A:1.
// Battle at Sarn Ford's When Revealed: the table is cleared of encounter cards (discarded, so no "destroyed" or "explored" effect hears it; Drogo stays), the Rafts leave the game, and each player is dealt 3 Brigand enemies, one at a time.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { isQuestCardType, isSideQuestType, printedOf, scenarioOwned } from "../../../core/printed.ts";
import { flagged, livingSeats, type ScenarioState, updateCard } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { reshuffleDiscard } from "../../../interpret/verbs.ts";
import { moveEncounter } from "../../encounter/moves.ts";
import { queueFront } from "../../eorl/isen/queue.ts";
import { raftOf } from "./raft.ts";

const IN_PLAY: ReadonlySet<string> = new Set(["staging", "activeLocation", "secondActiveLocation", "engaged", "play", "attached"]);

const isBrigand = (state: ScenarioState, id: string, trait: string, ctx: ReduceContext): boolean => printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy" && hasTrait(state, id, trait, ctx);

const engagedBrigands = (state: ScenarioState, seat: number, trait: string, ctx: ReduceContext): number => (state.seats[seat]?.engaged ?? []).filter((id) => isBrigand(state, id, trait, ctx)).length;

/** The encounter cards in play that are discarded, attachments first: not a quest stage, not Drogo (`lossOnLeavingPlay`). */
function encounterCardsInPlay(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => {
      if (!IN_PLAY.has(card.zone) || flagged(state, card.id, "lossOnLeavingPlay")) return false;
      const printed = printedOf(ctx.cards, card.code);
      return scenarioOwned(printed) && (!isQuestCardType(printed.type) || isSideQuestType(printed.type));
    })
    .sort((left, right) => Number(right.zone === "attached") - Number(left.zone === "attached"))
    .map((card) => card.id);
}

/** BrandywineClearForSarnFord: the Rafts are removed, the encounter cards in play are discarded, the Brigand enemies in the victory display join the encounter deck, and each player assigns 1 damage for each Brigand they were engaged with. */
export function clearForSarnFord(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const hurt = livingSeats(state).map((seat) => ({ seat, amount: engagedBrigands(state, seat, "Brigand", ctx) })).filter((one) => one.amount > 0);
  let next = state;
  for (const seat of livingSeats(state)) {
    const raft = raftOf(next, seat, ctx.cards);
    if (raft) next = moveCard(next, raft.id, { zone: "removed" });
  }
  for (const id of encounterCardsInPlay(next, ctx)) {
    if (!IN_PLAY.has(next.cards[id]?.zone ?? "removed")) continue;
    next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
  }
  for (const card of Object.values(next.cards)) {
    if (card.zone === "victory" && isBrigand(next, card.id, "Brigand", ctx)) next = updateCard(moveCard(next, card.id, { zone: "encounterDeck" }), card.id, { face: "down", controller: null });
  }
  // Each queued item goes ahead of the last, so the first player's is queued last.
  for (const { seat, amount } of hurt.reverse()) next = queueFront(next, seat, [{ verb: "AssignDamage", amount, pick: { type: "character", control: "you" } }], steps);
  return next;
}

/** The first enemy with `trait` from the top of the encounter deck engages the seat; the cards above it are discarded and an empty deck is reshuffled. Null when no such card is left. */
function drawUntilEngaged(state: ScenarioState, seat: number, trait: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  if (![...state.encounterDeck, ...state.encounterDiscard].some((id) => isBrigand(state, id, trait, ctx))) return null;
  let next = state;
  for (;;) {
    next = reshuffleDiscard(next, steps, "rr.running-out-of-cards");
    const id = next.encounterDeck[0];
    if (!id) return null;
    if (isBrigand(next, id, trait, ctx)) return moveEncounter(next, id, "engaged", seat, ctx, steps);
    next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
  }
}

/** BrandywineEngageBrigands: from the first player, one Brigand to each player in turn until each has `count` or none is left. */
export function engageBrigands(state: ScenarioState, instruction: InstructionOf<"BrandywineEngageBrigands">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seats = livingSeats(state);
  const from = Math.max(0, seats.indexOf(state.firstPlayer));
  const order = [...seats.slice(from), ...seats.slice(0, from)];
  let next = state;
  for (let turn = 0; turn < instruction.count; turn += 1) {
    for (const seat of order) {
      if (engagedBrigands(next, seat, instruction.trait, ctx) >= instruction.count) continue;
      const drawn = drawUntilEngaged(next, seat, instruction.trait, ctx, steps);
      if (!drawn) return next;
      next = drawn;
    }
  }
  return next;
}
