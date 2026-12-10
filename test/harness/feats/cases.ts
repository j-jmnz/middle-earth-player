// What the feat tests hand the judge: a scene is the runs a device holds (oldest first), the campaign saves and the printed lists. `earnedIn` is what the judge says is earned in it.
import { FEATS } from "../../../src/campaign/feats/catalogue.ts";
import { judge, type CampaignSave, type Judgement, type PrintedLists } from "../../../src/campaign/feats/judge.ts";
import type { RunRecord } from "../../../src/campaign/runs.ts";
import { hero } from "./runs.ts";

export type Scene = { runs: readonly RunRecord[]; saves?: readonly CampaignSave[]; printed?: PrintedLists };

/** One feat's pair of scenes: one that earns it and one that is a hair short of it. Each is built when asked, so a run exists once. */
export type FeatCase = { id: string; yes: () => Scene | readonly RunRecord[]; no: () => Scene | readonly RunRecord[] };

export const sceneOf = (made: Scene | readonly RunRecord[]): Scene => ("runs" in made ? made : { runs: made });

export function judged(made: Scene | readonly RunRecord[]): Judgement {
  const scene = sceneOf(made);
  return judge(FEATS, { runs: scene.runs, saves: scene.saves ?? [], hero, ...(scene.printed ? { printed: scene.printed } : {}) });
}

export const earnedIn = (made: Scene | readonly RunRecord[]): string[] => judged(made).earned.map((one) => one.id);

/** Several scenes as one device: the runs in the order given, every save, every printed list. */
export function together(scenes: readonly (Scene | readonly RunRecord[])[]): Scene {
  const all = scenes.map(sceneOf);
  const lists = all.flatMap((scene) => scene.printed?.lists ?? []);
  const earned = new Set(all.flatMap((scene) => [...(scene.printed?.earned ?? [])]));
  return { runs: all.flatMap((scene) => scene.runs), saves: all.flatMap((scene) => scene.saves ?? []), ...(lists.length > 0 ? { printed: { lists, earned } } : {}) };
}
