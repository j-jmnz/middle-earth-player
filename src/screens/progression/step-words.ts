// How a step is worded on the Release order screen and in the step picker. Pure.
import type { PoolReach } from "../../campaign/progression/pool";
import type { Words } from "../../ui/words";
import { seatLabel } from "../data/seats";
import { difficultyWord } from "../data/difficulty-words";
import { groupName, scenarioName } from "./names";
import type { QuestRow, StepKind, StepRow } from "./release-rows";

/** A quest's name, which says "(Nightmare)" for the quest of a Nightmare step: the same scenario is in the path twice. */
export function questName(scenarioId: string, nightmare: boolean, w: Words): string {
  return nightmare ? w.progNightmareQuest({ quest: scenarioName(scenarioId) }) : scenarioName(scenarioId);
}

/** A step kind in words. */
export function kindWord(kind: StepKind, w: Words): string {
  return { core: w.progKindCore, saga: w.progKindSaga, deluxe: w.progKindDeluxe, adventure: w.progKindAdventure, print: w.progKindPrint, nightmare: w.progKindNightmare }[kind];
}

/** "3 new player cards", "1 new player card", or "No new player cards". */
export function cardsWord(count: number, w: Words): string {
  return count === 0 ? w.progNoNewCards : w.progCardCount({ count });
}

/** The line under a step's name: its kind and its new cards ("Adventure Pack · 1 new player card"). */
export function stepLine(row: Pick<StepRow, "kind" | "newCards">, w: Words): string {
  return w.progKindLine({ kind: kindWord(row.kind, w), cards: cardsWord(row.newCards, w) });
}

/** The names of a step's quests in one line: what says which quests a Nightmare step holds, whose name does not. */
export const questList = (scenarios: readonly string[]): string => scenarios.map(scenarioName).join(", ");

/** The line of a step shown by its name alone. A Nightmare step names its quests, and its new cards only where it opens some (a start at it, by cycle). */
export function bareStepLine(row: Pick<StepRow, "kind" | "newCards" | "step">, w: Words): string {
  if (row.kind !== "nightmare") return stepLine(row, w);
  const holds = [questList(row.step.scenarios), row.newCards > 0 ? cardsWord(row.newCards, w) : null].filter((part) => part !== null).join(" · ");
  return w.progKindLine({ kind: kindWord(row.kind, w), cards: holds });
}

/** How far a pool goes, for "Only cards up to ...": the step's name, with the cycle whose later packs the pool holds too ("The Hunt for Gollum and all of Shadows of Mirkwood"). */
export function reachWord(reach: PoolReach, w: Words): string {
  return reach.cycle === null ? reach.step : w.progReachCycle({ step: reach.step, cycle: groupName(reach.cycle) });
}

/** "Won · Normal · True solo". */
export function wonLine(won: NonNullable<QuestRow["won"]>, w: Words): string {
  return w.progWon({ difficulty: difficultyWord(won.difficulty, w), seats: seatLabel(won.seats === 1 ? 1 : 2, w) });
}

/** The words under a quest that is not won: "Opens after ...", with "Also won in ... · Not won here" where a campaign or the Scenarios tab holds a win. */
export function questNote(quest: QuestRow, w: Words, placeName: (place: QuestRow["alsoWon"][number]) => string): string | null {
  if (quest.mark === "won") return quest.won ? wonLine(quest.won, w) : w.progStepWon;
  if (quest.mark === "coming") return w.progComingLater;
  const also = quest.alsoWon.length > 0 ? w.progAlsoWonIn({ place: quest.alsoWon.map(placeName).join(", ") }) : null;
  const after = quest.mark === "locked" && quest.opensAfter ? w.progOpensAfter({ quest: quest.opensAfter }) : null;
  return [after, also].filter((part) => part !== null).join(" · ") || null;
}

/** What a screen reader hears for a quest row: its name, how it stands and its note. */
export function questSpoken(quest: QuestRow, w: Words, placeName: (place: QuestRow["alsoWon"][number]) => string): string {
  const note = questNote(quest, w, placeName) ?? "";
  if (quest.mark === "won") return w.progQuestWon({ quest: quest.name, line: note });
  if (quest.mark === "coming") return w.progQuestComing({ quest: quest.name });
  if (quest.mark === "open") return note ? `${w.progQuestOpen({ quest: quest.name })}. ${note}` : w.progQuestOpen({ quest: quest.name });
  return w.progQuestLocked({ quest: quest.name, line: note });
}
