// The progression paths the app reads (docs/brief.md, Progression): data/progression.json, parsed once on first use.
import raw from "../../../data/progression.json";
import { progressionSchema, type ProgressionPath, type ProgressionStep } from "./schema.ts";

let parsed: readonly ProgressionPath[] | null = null;

/** Every path, in the file's order. */
export function progressionPaths(): readonly ProgressionPath[] {
  parsed ??= progressionSchema.parse(raw);
  return parsed;
}

/** The path with this id; an id the file does not hold throws. */
export function progressionPath(id: string): ProgressionPath {
  const found = progressionPaths().find((path) => path.id === id);
  if (found === undefined) throw new Error(`data/progression.json has no path "${id}"`);
  return found;
}

/** The step that holds a scenario, or undefined for a scenario no step holds (a fan-made or unbuilt one). */
export function stepOfScenario(path: ProgressionPath, scenarioId: string): ProgressionStep | undefined {
  return path.steps.find((step) => step.scenarios.includes(scenarioId));
}
