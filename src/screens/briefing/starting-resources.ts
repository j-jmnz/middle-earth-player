// The starting resources choice of the briefing and the standalone briefing (docs/design-system.md, Briefing; docs/plans/starting-resources.md): shown only while the
// Starting resources setting is on and the difficulty is Easy or Normal. A change of difficulty puts the choice back to the difficulty's printed number.
import { useStore } from "zustand";

import { printedStartingResources, startingResourceChoices, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { tableSettings } from "../../ui/table-settings";

/** Whether the Starting resources setting is on. */
export function useStartingResourcesOn(): boolean {
  return useStore(tableSettings, (state) => state.settings.startingResources);
}

/** The number the switch shows: the pick when the difficulty allows it, else the printed number; undefined while the setting is off or at Nightmare, where there is no switch. */
export function shownStartingResources(on: boolean, difficulty: Difficulty, picked: StartingResources | null): StartingResources | undefined {
  if (!on || startingResourceChoices(difficulty).length < 2) return undefined;
  return picked !== null && startingResourceChoices(difficulty).includes(picked) ? picked : printedStartingResources(difficulty);
}

/** The number the game is dealt with: stored only when it is not the printed one, so a game as printed carries nothing. */
export function dealtStartingResources(shown: StartingResources | undefined, difficulty: Difficulty): StartingResources | undefined {
  return shown !== undefined && shown !== printedStartingResources(difficulty) ? shown : undefined;
}
