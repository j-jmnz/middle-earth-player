// Rules: alep.the-hobbit-quest-structure, alep.the-hobbit-stages, alep.faq-the-hobbit-encounter-deck (data/rules/entries.json); ledger lines 503001:A:1, 503024:A:1, 503003:B:3, 503006:A:1. The five stage piles of The Hobbit: the encounter cards
// sorted by their Stage X Trait, faceup and out of play, and what We Must Away does with them as the main quest advances.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { pileOf, withPile } from "../../../core/piles.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { updateCard } from "../../../core/state.ts";
import { moveCard, moveToEncounterDeckDown } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { shuffleEncounterDeck } from "../../../interpret/verbs.ts";
import { STAGE_PILES, type StageNumber } from "./types.ts";

const STAGES = [2, 3, 4, 5, 6] as const satisfies readonly StageNumber[];
// The places an encounter card of a stage lies in when We Must Away returns it: the encounter deck and its discard pile, set aside and in play (not the victory display, a hand or a player's deck).
const RETURNS: ReadonlySet<string> = new Set(["encounterDeck", "encounterDiscard", "setAside", "staging", "seatStaging", "engaged", "activeLocation", "secondActiveLocation", "play", "attached"]);
const OUT_OF_PLAY: ReadonlySet<string> = new Set(["encounterDeck", "encounterDiscard", "setAside"]);

/** The stage number of the main quest: its place in the quest, from 1 (An Unexpected Party). 0 with no main quest. */
export function stageNumber(state: ScenarioState): number {
  const code = state.questStage == null ? null : state.cards[state.questStage]?.code;
  return code == null ? 0 : state.stages.findIndex((stage) => stage.code === code) + 1;
}

const traitOf = (ctx: ReduceContext, code: string, trait: string): boolean => printedOf(ctx.cards, code).traits.includes(trait);

/** CreateStagePiles (503001:A:1): every set-aside encounter card with a Stage X Trait joins the pile of its stage, faceup. The game's `hobbit` state starts here. */
export function createStagePiles(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next: ScenarioState = { ...state, hobbit: state.hobbit ?? { riddled: [], poison: {}, barrels: {} } };
  for (const stage of STAGES) next = withPile(next, STAGE_PILES[stage], pileOf(next, STAGE_PILES[stage]));
  for (const card of Object.values(state.cards)) {
    if (card.zone !== "setAside") continue;
    const stage = STAGES.find((num) => traitOf(ctx, card.code, `Stage ${num}`));
    if (stage != null) next = updateCard(moveCard(next, card.id, { zone: STAGE_PILES[stage] }), card.id, { face: "up", controller: null });
  }
  return next;
}

/** The cards that return to the Stage X pile: each card with the Trait in the places above, but a Muck Adder engaged with a player stays (503028:A:1). */
function returning(state: ScenarioState, stage: number, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => RETURNS.has(card.zone) && traitOf(ctx, card.code, `Stage ${stage}`) && !(card.zone === "engaged" && card.code === "503028"))
    .map((card) => card.id);
}

/** AdvanceStageFromPile (503024:A:1): the Stage X cards go back to their pile, the Stage X+1 pile is taken, its unique cards go set aside and the others are shuffled into the encounter deck. */
export function advanceStageFromPile(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const stage = stageNumber(state);
  if (stage < 1 || stage > 5) return state;
  let next = state;
  if (stage >= 2) {
    const back = STAGE_PILES[stage as StageNumber];
    for (const id of returning(state, stage, ctx)) next = updateCard(moveCard(next, id, { zone: back }), id, { face: "up", controller: null });
  }
  let shuffle = false;
  for (const id of pileOf(next, STAGE_PILES[(stage + 1) as StageNumber])) {
    const card = next.cards[id];
    if (!card) continue;
    if (printedOf(ctx.cards, card.code).isUnique) {
      next = moveCard(next, id, { zone: "setAside" });
      continue;
    }
    const put = moveToEncounterDeckDown(next, id);
    next = put.state;
    shuffle = shuffle || put.moved;
  }
  return shuffle ? shuffleEncounterDeck(next) : next;
}

/** MoveToStagePile (503003:B:3): every enemy in play with one of the Traits goes to the pile of the stage. */
export function moveToStagePile(state: ScenarioState, instruction: InstructionOf<"MoveToStagePile">, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const card of Object.values(state.cards)) {
    const printed = printedOf(ctx.cards, card.code);
    if (printed.type !== "enemy" || !RETURNS.has(card.zone) || OUT_OF_PLAY.has(card.zone)) continue;
    if (instruction.traits.some((trait) => printed.traits.includes(trait))) next = updateCard(moveCard(next, card.id, { zone: STAGE_PILES[instruction.stage] }), card.id, { face: "up", controller: null });
  }
  return next;
}

/** BuildFinalDeck (503006:A:1): the non-unique cards of the Stage 3 and Stage 6 piles are shuffled together into the encounter deck. */
export function buildFinalDeck(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const zone of [STAGE_PILES[3], STAGE_PILES[6]]) {
    for (const id of pileOf(next, zone)) {
      const card = next.cards[id];
      if (card && !printedOf(ctx.cards, card.code).isUnique) next = moveToEncounterDeckDown(next, id).state;
    }
  }
  return shuffleEncounterDeck(next);
}
