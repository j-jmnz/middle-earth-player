// The starting resources choice of the briefing and the standalone briefing (docs/design-system.md, Briefing; docs/brief.md, Core round): shown only while the
// Starting resources setting is on and the difficulty is Easy or Normal. A change of difficulty puts the choice back to the difficulty's printed number.
import { useState } from "react";
import { useStore } from "zustand";

import { isHouseRule, printedStartingResources, startingResourceChoices, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { tableSettings } from "../../ui/table-settings";

/** Whether the Starting resources setting is on. */
export function useStartingResourcesOn(): boolean {
  return useStore(tableSettings, (state) => state.settings.startingResources);
}

/** The number the switch shows: the pick when the difficulty allows it, else the printed number; undefined while the setting is off, at Nightmare or at an online table (the room deals the printed number), where there is no switch. */
export function shownStartingResources(on: boolean, difficulty: Difficulty, picked: StartingResources | null, online: boolean = false): StartingResources | undefined {
  if (!on || online || startingResourceChoices(difficulty).length < 2) return undefined;
  return picked !== null && startingResourceChoices(difficulty).includes(picked) ? picked : printedStartingResources(difficulty);
}

/** The number the game is dealt with: stored only when it is not the printed one, so a game as printed carries nothing. */
export function dealtStartingResources(shown: StartingResources | undefined, difficulty: Difficulty): StartingResources | undefined {
  return isHouseRule(difficulty, shown) ? shown : undefined;
}

/** The house rule's state of one briefing: the number shown (under the switch), the number dealt, the pick and the reset a change of difficulty makes. Online, the room deals the printed number, so none is shown or dealt. */
export function useStartingResources(difficulty: Difficulty, initial: StartingResources | null, online: boolean = false) {
  const on = useStartingResourcesOn();
  const [picked, setPicked] = useState<StartingResources | null>(initial);
  const shown = shownStartingResources(on, difficulty, picked, online);
  return { shown, dealt: dealtStartingResources(shown, difficulty), pick: setPicked, reset: () => setPicked(null) };
}
