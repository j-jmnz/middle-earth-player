// The new cards of a step as a route parameter (`pack` of /pool, `add` of the deck editor) and as the pool's Pack filter (docs/design-system.md, Progression). The parameter names the step, not its
// packs, so the pool shows the cards the step's line counts, under the step's name. Pure.
import { findProgressionPath } from "../../campaign/progression/paths";
import { packsBefore } from "../../campaign/progression/pool";
import type { StepPick } from "../pool/filter";

/** The parameter for the step of a path, for a progression with or without the Saga Expansions. */
export const stepParam = (pathId: string, stepId: string, sagas: boolean): string => [pathId, stepId, sagas ? "sagas" : "no-sagas"].join("/");

/** The Pack filter the parameter asks for, or null when it names no step (a link from another build). */
export function stepPick(param: string | null): StepPick | null {
  const [pathId = "", stepId = "", sagas] = (param ?? "").split("/");
  const path = findProgressionPath(pathId);
  const step = path?.steps.find((one) => one.id === stepId);
  if (!path || !step) return null;
  // The fan-made steps count as walked: a fan-made pack prints no official card, so it holds nothing back.
  return { kind: "step", name: step.name, packs: step.packs, held: packsBefore(path, stepId, { sagas: sagas === "sagas", fanMade: true }) };
}
