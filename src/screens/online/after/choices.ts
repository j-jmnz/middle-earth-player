// The choices of Play again on an online result (docs/design-system.md, Online play, After the game): the next scenario of the box, the same scenario, and the same scenario one difficulty harder. A choice the app cannot play is not
// offered. Pure: the box, what the app plays and what it plays on Nightmare come in as arguments.
import { DIFFICULTIES, type Difficulty } from "../../../catalog/scenario-data";
import { isNightmarePlayable, isPlayable } from "../../../campaign/playable";
import { boxOf, scenarioOf } from "../../data/campaign-data";

export type AgainChoice = { id: "next" | "same" | "harder"; scenarioId: string; difficulty: Difficulty };

export type AgainFacts = { scenarioId: string; difficulty: Difficulty; /** The scenarios of the scenario's box, in order; null for a scenario no box lists. */ box: readonly string[] | null; playable: (scenarioId: string) => boolean; nightmare: (scenarioId: string) => boolean };

/** The difficulty above `difficulty` that `scenarioId` is played on, or null at the hardest and where the scenario has no harder one. */
export function harderThan(difficulty: Difficulty, nightmare: boolean): Difficulty | null {
  const next = DIFFICULTIES[DIFFICULTIES.indexOf(difficulty) + 1];
  return next === undefined || (next === "Nightmare" && !nightmare) ? null : next;
}

/** The choices in the order the sheet shows them. The next scenario keeps the difficulty, or Normal where it has no Nightmare deck the app plays. */
export function againChoices(facts: AgainFacts): AgainChoice[] {
  const choices: AgainChoice[] = [];
  const at = facts.box?.indexOf(facts.scenarioId) ?? -1;
  const next = facts.box && at >= 0 ? facts.box[at + 1] : undefined;
  if (next !== undefined && facts.playable(next)) choices.push({ id: "next", scenarioId: next, difficulty: facts.difficulty === "Nightmare" && !facts.nightmare(next) ? "Normal" : facts.difficulty });
  choices.push({ id: "same", scenarioId: facts.scenarioId, difficulty: facts.difficulty });
  const harder = harderThan(facts.difficulty, facts.nightmare(facts.scenarioId));
  if (harder !== null) choices.push({ id: "harder", scenarioId: facts.scenarioId, difficulty: harder });
  return choices;
}

/** The choices for a finished game, read from the app's own data. */
export const againChoicesOf = (scenarioId: string, difficulty: Difficulty): AgainChoice[] =>
  againChoices({ scenarioId, difficulty, box: boxOf(scenarioId)?.scenarios ?? null, playable: (id) => isPlayable(id) && scenarioOf(id) !== null, nightmare: isNightmarePlayable });
