// The rows that open a campaign's scenarios as card groups (scenario-group.ts): the campaign's cards screen, which the campaign setup's
// Later scenarios row and the path's Campaign cards button open (docs/design-system.md, Campaign setup). Each says the scenario's place in the book and what its encounter deck holds in Normal. Pure.
import { printedScenarioName } from "../../campaign/printed-name";
import { scenarioOf } from "../data/campaign-data";
import { wordsNow, type Words } from "../../ui/words";
import { setsCount } from "./group-types";

export type ScenarioRow = { id: string; number: number; name: string; detail: string };

/** "3 sets · 36 cards": the booklet's sets and their Normal counts, as the briefing counts them. */
export function encounterWords(sets: readonly { count: number }[], w: Words = wordsNow()): string {
  return w.setupCardsSets({ sets: sets.length, cards: w.briefingCardCount({ count: setsCount(sets) }) });
}

/** "Stages 1 to 3", "Stage 1". */
export function stagesWords(count: number, w: Words = wordsNow()): string {
  return count === 1 ? w.setupCardsStage : w.setupCardsStages({ count });
}

/** The campaign's scenarios from the one after `after` (0 for all), in book order; a scenario with no file is left out. */
export function scenarioRows(scenarios: readonly string[], after = 0, w: Words = wordsNow()): ScenarioRow[] {
  return scenarios.slice(after).flatMap((id, at): ScenarioRow[] => {
    const scenario = scenarioOf(id);
    if (!scenario) return [];
    const number = after + at + 1;
    return [{ id, number, name: printedScenarioName(scenario.name), detail: `${w.scnNumber({ number })} · ${encounterWords(scenario.encounterSets, w)}` }];
  });
}
