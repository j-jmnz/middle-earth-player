// The line the table menu opens with for a game dealt for a progression: its name and the step its quest is printed in (docs/design-system-table.md, Table menu).
import { useProgressions } from "../data/progression-store";
import { progressionPath, stepOfScenario } from "../../campaign/progression/paths";
import type { Progression } from "../../campaign/progression/row";
import type { Words } from "../../ui/words";

/** "Progression 2 · Khazad-dûm", or just the name when the data has no step for the quest. */
export function headingOf(progression: Pick<Progression, "name" | "path">, scenarioId: string, w: Pick<Words, "progBriefingEyebrow">): string {
  let step = "";
  try {
    step = stepOfScenario(progressionPath(progression.path), scenarioId)?.name ?? "";
  } catch {
    step = "";
  }
  return step === "" ? progression.name : w.progBriefingEyebrow({ name: progression.name, step });
}

/** The heading for a game's tag, or null for a game with none or a progression the device no longer holds. */
export function useProgressionHeading(tagId: string | null, scenarioId: string, w: Pick<Words, "progBriefingEyebrow">): string | null {
  const progressions = useProgressions();
  const progression = tagId === null ? undefined : progressions.find((item) => item.id === tagId);
  return progression ? headingOf(progression, scenarioId, w) : null;
}
