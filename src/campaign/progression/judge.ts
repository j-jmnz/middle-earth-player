// The judge of a progression (docs/brief.md, Progression): from the run records alone, which quests are won, which are locked and where the
// player stands. Nothing is saved, so an Undo that takes a finished game back, a deleted run and a restored backup change the answer by
// themselves. Pure.
import { DIFFICULTIES, type Difficulty } from "../../catalog/scenario-data.ts";
import { readRunSetup, type ProgressionTag, type RunSetup } from "../run-facts/run-setup.ts";
import type { RunRecord } from "../runs.ts";
import { poolOf, stepsOf } from "./pool.ts";
import type { Progression } from "./row.ts";
import type { ProgressionPath, ProgressionStep } from "./schema.ts";

/** A run as the judge reads it: the columns of `RunRecord` it needs and the setup read once (`readRunSetup`). */
export type JudgedRun = { run: Pick<RunRecord, "scenarioId" | "result" | "kind" | "campaignId">; setup: RunSetup | null };

/** The run of a stored row: its `setup` column is read here, a column that does not read leaves the run with no tag. */
export function judgedRun(row: Pick<RunRecord, "scenarioId" | "result" | "kind" | "campaignId"> & { setup: unknown }): JudgedRun {
  return { run: { scenarioId: row.scenarioId, result: row.result, kind: row.kind, campaignId: row.campaignId }, setup: readRunSetup(row.setup ?? null) };
}

export type StepState = "locked" | "open" | "won" | "skipped" | "coming";

/** `coming`: the scenario is not playable yet (src/campaign/playable.ts). Such a quest is neither won nor locked, and it holds no quest after it. */
export type QuestProgress = { scenarioId: string; won: boolean; locked: boolean; coming: boolean };

export type StepProgress = { step: ProgressionStep; state: StepState; quests: QuestProgress[] };

export type ProgressionProgress = {
  /** The steps the progression walks (the sagas and the fan-made steps only when they are on), in path order. */
  steps: StepProgress[];
  /** The current step: the first that is not done and not skipped. Null when every step is done. */
  current: string | null;
  /** The current quest: the first quest of the current step that is not won. Null when every step is done. */
  currentQuest: string | null;
  /** The step whose pool holds the next deal: the current step, or the last one when every step is done. */
  poolStep: string;
};

/** The difficulties that count for a win: Easy is the way past a quest the player cannot win; Nightmare never counts. */
const COUNTING: readonly Difficulty[] = ["Easy", "Normal"];

/** Whether a run is a win of this progression, as far as its own record says: its tag, a win, a counting difficulty and a deck of the pool of its step. Returns the index of the tag's step in `steps`, or null. */
function winStepOf(read: JudgedRun, progression: Progression, steps: readonly ProgressionStep[], pools: readonly ReadonlySet<string>[]): number | null {
  const { setup } = read;
  const tag = setup?.progression;
  if (!setup || !tag || tag.id !== progression.id || read.run.result !== "won" || !COUNTING.includes(setup.difficulty)) return null;
  const at = steps.findIndex((step) => step.id === tag.step);
  const pool = pools[at];
  if (!pool || setup.seats.length === 0) return null;
  // The pool is checked again with the packs the run kept: a run from an older build, a restored backup or an edited row cannot count a deck the deal would refuse. A run with no packs counts for nothing.
  const inPool = setup.seats.every((seat) => seat.packs !== null && seat.packs.every((printed) => printed.some((pack) => pool.has(pack))));
  return inPool ? at : null;
}

/**
 * Where a progression stands, from its runs. A quest is open when every quest before it that is not skipped is won (and the ones before it in
 * its own step); a quest of a skipped step is open on the same rule. A win counts when the run has the progression's tag, a win, Easy or
 * Normal, a deck of the pool and a quest that was open. A step before the progression's start and an optional step the player skipped are
 * skipped. `fanMade` says whether fan-made content is on: only then do the path's fan-made steps count. `playable` says which scenarios the app deals: a quest it does not deal
 * is Coming later (`coming`) and holds no quest after it; a step of such quests alone is Coming later too. The screens pass `isPlayable` (src/screens/progression/progress.ts).
 */
export function progressOf(progression: Progression, path: ProgressionPath, runs: readonly JudgedRun[], fanMade: boolean = false, playable: (scenarioId: string) => boolean = () => true): ProgressionProgress {
  const steps = stepsOf(path, { sagas: progression.sagas, fanMade });
  const pools = steps.map((step) => new Set(poolOf(path, step.id, progression.sagas, fanMade)));
  const startAt = Math.max(0, path.steps.findIndex((step) => step.id === progression.start));
  const before = steps.map((step) => path.steps.indexOf(step) < startAt);
  const optionalSkip = steps.map((step, at) => !before[at] && step.optional && progression.skipped.includes(step.id));
  // The earliest step a win of each quest was dealt from: a smaller pool is only stricter, so it is the best a win can have.
  const dealtFrom = new Map<string, number>();
  for (const read of runs) {
    const at = winStepOf(read, progression, steps, pools);
    if (at !== null) dealtFrom.set(read.run.scenarioId, Math.min(at, dealtFrom.get(read.run.scenarioId) ?? at));
  }
  const coming = steps.map((step) => step.scenarios.map((scenarioId) => !playable(scenarioId)));
  const won = steps.map((step) => step.scenarios.map(() => false));
  const locked = steps.map((step) => step.scenarios.map(() => true));
  // The first pass: the steps in play, whose quests are open one after the other. A win was dealt from the step of its quest (the pool of the current step).
  let blocked = false;
  steps.forEach((step, at) => {
    if (before[at] || optionalSkip[at]) return;
    step.scenarios.forEach((scenarioId, quest) => {
      // A quest that is Coming later is open to no one and holds no one.
      if (coming[at]![quest]) {
        locked[at]![quest] = false;
        return;
      }
      locked[at]![quest] = blocked;
      const from = dealtFrom.get(scenarioId);
      won[at]![quest] = !blocked && from !== undefined && from <= at;
      if (!won[at]![quest]) blocked = true;
    });
  });
  const inPlay = steps.map((_, at) => !before[at] && !optionalSkip[at]);
  const undone = (at: number): boolean => won[at]!.some((one, quest) => !one && !coming[at]![quest]);
  const unwonAt = steps.findIndex((_, at) => inPlay[at] && undone(at));
  const lastAt = steps.length - 1;
  const currentAt = unwonAt < 0 ? lastAt : unwonAt;
  // The second pass: a quest of a skipped step is open when every quest before it in play is won, and its own step's earlier quests too. A win was dealt from a step the player had reached.
  steps.forEach((step, at) => {
    if (!optionalSkip[at]) return;
    const required = steps.some((_, other) => other < at && inPlay[other] && undone(other));
    let behind = required;
    step.scenarios.forEach((scenarioId, quest) => {
      if (coming[at]![quest]) {
        locked[at]![quest] = false;
        return;
      }
      locked[at]![quest] = behind;
      const from = dealtFrom.get(scenarioId);
      won[at]![quest] = !behind && from !== undefined && from <= currentAt;
      if (!won[at]![quest]) behind = true;
    });
  });
  const progress: StepProgress[] = steps.map((step, at) => {
    const all = !undone(at);
    const state: StepState = before[at] ? "skipped" : coming[at]!.every((one) => one) ? "coming" : all ? "won" : optionalSkip[at] ? "skipped" : at === currentAt && unwonAt >= 0 ? "open" : "locked";
    return { step, state, quests: step.scenarios.map((scenarioId, quest) => ({ scenarioId, won: won[at]![quest] === true, locked: locked[at]![quest] === true, coming: coming[at]![quest] === true })) };
  });
  const current = unwonAt < 0 ? null : (steps[unwonAt]?.id ?? null);
  const currentQuest = unwonAt < 0 ? null : (progress[unwonAt]?.quests.find((quest) => !quest.won && !quest.coming)?.scenarioId ?? null);
  return { steps: progress, current, currentQuest, poolStep: steps[currentAt]?.id ?? "" };
}

/** The difficulties a quest offers: none for a quest that is locked or not in the progression; Easy and Normal for an open quest; Nightmare too on a quest already won, since a Nightmare deck came out years after its quest. The caller drops Nightmare where the scenario has no playable deck. */
export function difficultiesOf(progress: ProgressionProgress, scenarioId: string): Difficulty[] {
  const quest = progress.steps.flatMap((step) => step.quests).find((one) => one.scenarioId === scenarioId);
  if (!quest || quest.locked || quest.coming) return [];
  return DIFFICULTIES.filter((difficulty) => difficulty !== "Nightmare" || quest.won);
}

/** What a deal from the progression is stamped with and held to: the tag the run keeps and the pool of its step, or null for a quest the progression does not offer now (locked, unknown, or before its start). */
export function dealOf(progression: Progression, path: ProgressionPath, progress: ProgressionProgress, scenarioId: string, fanMade: boolean = false): { tag: ProgressionTag; pool: ReadonlySet<string> } | null {
  if (difficultiesOf(progress, scenarioId).length === 0) return null;
  return { tag: { id: progression.id, step: progress.poolStep }, pool: new Set(poolOf(path, progress.poolStep, progression.sagas, fanMade)) };
}

/** A place a quest was won other than the progression: a campaign (its id) or a game from the Scenarios tab. */
export type WonPlace = { kind: "campaign"; campaignId: string } | { kind: "standalone" };

/** The other places a won run of the scenario came from, each once, in the order of the runs: "Also won in" on the Release order screen. A run that carries this progression's tag is the progression's own and is left out. */
export function alsoWonIn(runs: readonly JudgedRun[], scenarioId: string, progressionId: string): WonPlace[] {
  const out: WonPlace[] = [];
  for (const { run, setup } of runs) {
    if (run.scenarioId !== scenarioId || run.result !== "won" || setup?.progression?.id === progressionId) continue;
    const place: WonPlace = run.kind === "campaign" && run.campaignId !== null ? { kind: "campaign", campaignId: run.campaignId } : { kind: "standalone" };
    if (!out.some((one) => one.kind === place.kind && (one.kind !== "campaign" || (place.kind === "campaign" && one.campaignId === place.campaignId)))) out.push(place);
  }
  return out;
}

/** What a progression's journey shows on the hub: the current step and quest and the steps done against the steps it has. A skipped step is neither done nor counted; one skipped and later won is both. */
export type JourneySummary = { step: ProgressionStep | null; scenarioId: string | null; done: number; total: number };

export function summaryOf(progress: ProgressionProgress): JourneySummary {
  const counted = progress.steps.filter((one) => one.state !== "skipped" && one.state !== "coming");
  const step = progress.steps.find((one) => one.step.id === progress.current)?.step ?? null;
  return { step, scenarioId: progress.currentQuest, done: counted.filter((one) => one.state === "won").length, total: counted.length };
}
