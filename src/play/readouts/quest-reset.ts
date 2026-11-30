// Rules: sotm.reset-the-quest-deck, rr.quest-advancement, rr.objective-cards (data/rules/entries.json); ledger lines 02013:B:1, 02014:A:2.
//
// A quest deck that goes back to an earlier stage ("reset the quest deck to stage 2B", 02013:B:1) is an advance step in the engine's log (families/nightmare/dungeon.ts, returnToStage), the same step a forward advance makes. The table tells it as a
// return, not an advance: the banner's beat and the quest advance screen's overline (docs/design-system-table.md, Last move). A claimed objective that went back into the encounter deck from its hero (Signs of Gollum when its hero is damaged or
// leaves play, 02014:A:2; False Lead, 02022:A:1) makes no step at all, so the banner reads it from the two states: without it a reset reads as if a hero still held a Clue. Pure.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { stageNumberOf } from "../../rules/families/armies/stages.ts";

// The stage number of a card in the quest deck's order, 0 for a card that is no numbered stage (a branch, a seat's own stage) or a state that holds no quest deck.
function numberOf(state: ScenarioState, cardId: string | null | undefined): number {
  const code = cardId ? state.cards?.[cardId]?.code : undefined;
  return code && state.stages ? stageNumberOf(state, code) : 0;
}

/**
 * Whether the advance step at `index` took the quest back to an earlier stage: a stage before the one in play before the intent, or before one an earlier advance of the same intent reached (stage 2B defeated, stage 3 revealed with no hero holding a
 * Clue, back to stage 2B). Separate stages (Fog on the Barrow-downs' return to stage 3B) and the Stormcaller's stages are told by their own words.
 */
export function wentBack(before: ScenarioState, steps: readonly EngineStep[], index: number): boolean {
  const step = steps[index];
  if (step?.kind !== "advance" || step.stormcaller === true || before.separate === true) return false;
  const to = numberOf(before, step.cardId);
  if (to === 0) return false;
  const reached = steps.slice(0, index).flatMap((earlier) => (earlier.kind === "advance" && earlier.stormcaller !== true ? [numberOf(before, earlier.cardId)] : []));
  return Math.max(numberOf(before, before.questStage), ...reached) > to;
}

/** The banner's beat for the advance step at `index` when it is a return (wentBack): "The quest goes back" over "The quest goes back to stage 2: A New Terror Abroad". Null for an advance forward. `name` names the stage. */
export function backBeat(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], index: number, name: string): { title: string; text: string } | null {
  const step = steps[index];
  if (step?.kind !== "advance" || !wentBack(before, steps, index)) return null;
  return { title: "The quest goes back", text: `The quest goes back to stage ${numberOf(after, step.cardId)}: ${name}` };
}

/** The quest advance screen's overline for a stage the quest went back to: "Back to stage 2 of 3". */
export const backEyebrow = (stageWords: string): string => `Back to ${stageWords.charAt(0).toLowerCase()}${stageWords.slice(1)}`;

/** The line the quest advance screen puts first under a stage the quest went back to. */
export const BACK_DETAIL = "The quest deck went back to this stage, with no progress on it";

/**
 * A line for each claimed objective that was attached to a hero before the intent and is in the encounter deck after it: "Signs of Gollum leaves Aragorn and goes back into the encounter deck". `name` names a card by its instance.
 */
export function objectiveBackLines(before: ScenarioState, after: ScenarioState, name: (cardId: string) => string): string[] {
  return Object.values(before.cards).flatMap((card) => {
    const host = card.host != null ? before.cards[card.host] : undefined;
    if (card.claimed !== true || card.zone !== "attached" || host?.zone !== "heroes" || after.cards[card.id]?.zone !== "encounterDeck") return [];
    return [`${name(card.id)} leaves ${name(host.id)} and goes back into the encounter deck`];
  });
}

export const OBJECTIVE_BACK_TITLE = "Back into the encounter deck";
