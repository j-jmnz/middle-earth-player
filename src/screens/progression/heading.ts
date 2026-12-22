// The line the table menu opens with for a game dealt for a progression: its name and the step its quest is printed in (docs/design-system-table.md, Table menu).
import { useProgressions } from "../data/progression-store";
import { findProgressionPath, stepOfScenario } from "../../campaign/progression/paths";
import type { Progression } from "../../campaign/progression/row";
import type { Words } from "../../ui/words";

/** "Progression 2 · Khazad-dûm", or just the name when the data has no step for the quest. */
export function headingOf(progression: Pick<Progression, "name" | "path">, scenarioId: string, w: Pick<Words, "progBriefingEyebrow">): string {
  const path = findProgressionPath(progression.path);
  const step = (path ? stepOfScenario(path, scenarioId)?.name : undefined) ?? "";
  return step === "" ? progression.name : w.progBriefingEyebrow({ name: progression.name, step });
}

/** The progression a game's tag names and the heading for it, or null for a game with none or a progression the device no longer holds. */
export function useGameProgression(tagId: string | null, scenarioId: string, w: Pick<Words, "progBriefingEyebrow">): { progression: Progression; heading: string } | null {
  const progressions = useProgressions();
  const progression = tagId === null ? undefined : progressions.find((item) => item.id === tagId);
  return progression ? { progression, heading: headingOf(progression, scenarioId, w) } : null;
}
