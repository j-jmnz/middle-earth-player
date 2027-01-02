// The bonus of a progression (docs/brief.md, Progression; user request, issue #803): once the five quests of the Core Set and The Dark of Mirkwood are won in it, the screens point to the
// campaign of those quests, Mirkwood Paths. The campaign is open to anyone from Campaigns with or without it: this only says where it is. Pure.
import type { ProgressionProgress } from "./judge.ts";

/** The campaign of the five quests (data/campaigns/mirkwood-paths.json). */
export const CORE_CAMPAIGN = "mirkwood-paths";

/** The step that offers the campaign: the later, in path order, of the steps that hold its `quests`, once every one is won on its own step (a quest won at a Nightmare step alone is no
 * such win, and a quest before the progression's start is never won in it). Null until then. */
export function coreCampaignStep(progress: ProgressionProgress, quests: readonly string[]): string | null {
  const ordinary = progress.steps.filter((one) => one.step.nightmare !== true);
  const wonAt = quests.map((quest) => ordinary.findIndex((one) => one.quests.some((each) => each.scenarioId === quest && each.won)));
  if (wonAt.length === 0 || wonAt.includes(-1)) return null;
  return ordinary[Math.max(...wonAt)]?.step.id ?? null;
}
