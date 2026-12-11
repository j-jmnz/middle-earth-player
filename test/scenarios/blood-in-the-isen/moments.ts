import type { Effect } from "../../../src/catalog/boundary.ts";
import { EFFECTS } from "../../../src/effects/index.ts";
import type { EngineStep } from "../../../src/rules/core/intents.ts";
import type { ScenarioState } from "../../../src/rules/core/state.ts";
import { syncConstants } from "../../../src/rules/interpret/constants.ts";
import { idOf, tableFromLayout, type Layout } from "../../harness/scene-kit.ts";

// Test helper. The small readers the tests of Blood in the Isen share: a table from a layout with its constants applied, the tokens on a card, the seat a card is engaged with, and the seats an enemy engaged during a run.
export const ISEN = "blood-in-the-isen";

/** A table of the scenario with its constant effects applied (the records, or the list a `lineSpec` check is given). `extra` names player cards of data/cards the layout places. */
export function isenTable(layout: Layout, effects: readonly Effect[] = EFFECTS, extra: readonly string[] = []) {
  const made = tableFromLayout(ISEN, layout, { effects, extra });
  return { ...made, state: syncConstants(made.state, made.ctx) };
}

/** The resource tokens on the first card with the code. */
export const tokensOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? 0;

/** The damage on the first card with the code. */
export const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

/** The seat the card is engaged with, or null when it is not engaged. */
export const engagedWith = (state: ScenarioState, code: string): number | null => {
  const card = state.cards[idOf(state, code)];
  return card?.zone === "engaged" ? (card.controller ?? null) : null;
};

/** The seats the enemy engaged, in order, from the steps of a run. */
export const engagedSeats = (state: ScenarioState, steps: readonly EngineStep[], code: string): number[] => {
  const id = idOf(state, code);
  return steps.flatMap((step) => (step.kind === "engage" && step.enemyId === id ? [step.seat] : []));
};

/** The answer of a choice: the option when it is offered, else the first. */
export const choosing = (wanted: string) => (options: readonly string[]): string => (options.includes(wanted) ? wanted : (options[0] ?? ""));

/** The answers to the choices of a moment, in order: an option, or the code of a card a Pick offers. The first option answers what is left; `asked` lists the options each choice offered. */
export function answering(...wanted: readonly string[]) {
  const queue = [...wanted];
  const asked: (readonly string[])[] = [];
  const pick = (state: ScenarioState): string => {
    if (state.window?.kind !== "choose") return "";
    const options = state.window.options;
    asked.push(options);
    const want = queue.shift();
    return options.find((option) => option === want || state.cards[option]?.code === want) ?? options[0] ?? "";
  };
  return { pick, asked };
}
