// The judge of a progression (docs/brief.md, Progression): from the run records alone, which quests are won, which are locked and where the
// player stands. Nothing is saved, so an Undo that takes a finished game back, a deleted run and a restored backup change the answer by
// themselves. Pure.
import { DIFFICULTIES, type Difficulty } from "../../catalog/scenario-data.ts";
import { readRunSetup, type ProgressionTag, type RunSetup } from "../run-facts/run-setup.ts";
import type { RunRecord } from "../runs.ts";
import { choicesOf, poolOf, poolsOf, stepsOf } from "./pool.ts";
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
/** What the app deals: `nightmare` asks whether the quest's Nightmare deck is playable, for a quest of a Nightmare step. */
export type Playable = (scenarioId: string, nightmare: boolean) => boolean;

export type QuestProgress = {
  scenarioId: string;
  won: boolean;
  locked: boolean;
  coming: boolean;
  /** The difficulty and seats of the latest win that counts, for "Won · Normal · True solo"; null while the quest is not won. */
  win: { difficulty: Difficulty; seats: number } | null;
};

export type StepProgress = { step: ProgressionStep; state: StepState; quests: QuestProgress[] };

export type ProgressionProgress = {
  /** The steps the progression walks (the sagas and the fan-made steps only when they are on), in path order. */
  steps: StepProgress[];
  /** The current step: the first that is not done and not skipped. Null when every step is done. */
  current: string | null;
  /** The current quest: the first quest of the current step that is not won. Null when every step is done. */
  currentQuest: string | null;
  /** Whether the current step is a Nightmare step, so the current quest is played at Nightmare. */
  currentNightmare: boolean;
  /** The step whose pool holds the next deal: the current step, or the last one when every step is done. */
  poolStep: string;
};

/** Whether a step is a release of Nightmare decks: its quests are won at Nightmare alone. */
const isNightmareStep = (step: ProgressionStep): boolean => step.nightmare === true;

/** The step of a quest a win at this difficulty counts for: a win at Nightmare for the Nightmare step that holds the quest, a win at Easy or Normal (the way past a quest the player
 * cannot win) for its own step. Undefined for a Nightmare win on a path with no Nightmare steps, which counts for nothing. The one place that says so. */
export function stepOfWin(steps: readonly ProgressionStep[], scenarioId: string, difficulty: Difficulty): ProgressionStep | undefined {
  const nightmare = difficulty === "Nightmare";
  return steps.find((step) => isNightmareStep(step) === nightmare && step.scenarios.includes(scenarioId));
}

// A quest is twice in a path with Nightmare steps, so what a run says of it is kept by the quest and the kind of step.
const questKey = (scenarioId: string, nightmare: boolean): string => `${nightmare ? "nightmare:" : ""}${scenarioId}`;

/** What the judge keeps of a run that counts: its place among the steps (the step it was dealt from), the step it counts for, the quest's key there, and the difficulty and seats that "Won · Normal · True solo" says. */
type CountedRun = { dealtFrom: number; at: number; key: string; win: { difficulty: Difficulty; seats: number } };

/** The run as the progression reads it: its own record (the tag, a win, a step it counts for) and the deck it brought against the pool of its step; null when it counts for nothing. */
function countedRunOf(read: JudgedRun, progression: Progression, steps: readonly ProgressionStep[], pools: readonly ReadonlySet<string>[]): CountedRun | null {
  const { setup } = read;
  const tag = setup?.progression;
  if (!setup || !tag || tag.id !== progression.id || read.run.result !== "won") return null;
  const printed = stepOfWin(steps, read.run.scenarioId, setup.difficulty);
  if (!printed) return null;
  const from = steps.findIndex((step) => step.id === tag.step);
  const pool = pools[from];
  if (!pool || setup.seats.length === 0) return null;
  // The pool is checked again with the packs the run kept: a run from an older build, a restored backup or an edited row cannot count a deck the deal would refuse. A run with no packs counts for nothing.
  const inPool = setup.seats.every((seat) => seat.packs !== null && seat.packs.every((printed) => printed.some((pack) => pool.has(pack))));
  return inPool ? { dealtFrom: from, at: steps.indexOf(printed), key: questKey(read.run.scenarioId, isNightmareStep(printed)), win: { difficulty: setup.difficulty, seats: setup.seats.length } } : null;
}

/** Whether a run is a win of this progression as far as its own record says (the outcome screen asks it of the game's run before the run is written). */
export function runCounts(read: JudgedRun, progression: Progression, path: ProgressionPath, fanMade: boolean = false): boolean {
  const steps = stepsOf(path, { sagas: progression.sagas, fanMade });
  return countedRunOf(read, progression, steps, poolsOf(path, choicesOf(progression, fanMade))) !== null;
}

/**
 * Where a progression stands, from its runs. The steps are named by what the player did to them:
 * - set aside: a step before the progression's start, and an optional step the player skipped. It holds no step after it.
 * - passed: a step not won while a run of the progression was dealt from a later step (the player went on: a skipped step they came back to, a scenario the app only
 *   deals since an update). It reads open and playable, is dealt from the pool of the current step, and holds nothing: a win cannot take the player back.
 * - held: every other step in play. A quest of it is open when every quest before it is won (the ones of its own step too).
 * A win counts when the run has the progression's tag, a win, a step it counts for (`stepOfWin`), a deck of the pool and a quest that was open. The quests of a Nightmare step are open
 * together: none holds another, and together they hold the next step. `fanMade` says whether fan-made content is on: only then do the path's fan-made steps count. `playable` says which
 * quests the app deals: a quest it does not deal is Coming later (`coming`) and holds no quest after it; a step of such quests alone is Coming later too. The screens pass `dealtByApp`
 * (src/screens/progression/progress.ts).
 */
export function progressOf(progression: Progression, path: ProgressionPath, runs: readonly JudgedRun[], fanMade: boolean = false, playable: Playable = () => true): ProgressionProgress {
  const steps = stepsOf(path, { sagas: progression.sagas, fanMade });
  const pools = poolsOf(path, choicesOf(progression, fanMade));
  const startAt = Math.max(0, path.steps.findIndex((step) => step.id === progression.start));
  const beforeStart = steps.map((step) => path.steps.indexOf(step) < startAt);
  const skippedByPlayer = steps.map((step, at) => !beforeStart[at] && step.optional && progression.skipped.includes(step.id));
  const setAside = steps.map((_, at) => beforeStart[at] === true || skippedByPlayer[at] === true);
  // The runs that count: the earliest step a win of each quest (`questKey`) was dealt from (a smaller pool is only stricter, so it is the best a win can have) and the latest win's words.
  // `reach` is the latest step a counted run was dealt from: a tag is the step the player stood at when the game was dealt (`poolStep`), so it says how far the player has been.
  let reach = -1;
  const dealtFrom = new Map<string, number>();
  const wonAs = new Map<string, CountedRun["win"]>();
  for (const read of runs) {
    const counted = countedRunOf(read, progression, steps, pools);
    if (!counted) continue;
    dealtFrom.set(counted.key, Math.min(counted.dealtFrom, dealtFrom.get(counted.key) ?? counted.dealtFrom));
    wonAs.set(counted.key, counted.win);
    // A win of a quest of an earlier step than the one it was dealt from (a quest the player came back to) says nothing of how far the player has been.
    if (counted.at >= counted.dealtFrom) reach = Math.max(reach, counted.dealtFrom);
  }
  const coming = steps.map((step) => step.scenarios.map((scenarioId) => !playable(scenarioId, isNightmareStep(step))));
  const won = steps.map((step) => step.scenarios.map(() => false));
  const locked = steps.map((step) => step.scenarios.map(() => true));
  /** Walks the quests of a step: each is open while none before it is unwon (in a Nightmare step, while the step is not held), and counts as won when a win was dealt from a step no later than `ceiling`. Returns whether a quest is still unwon after it (the next step is held). */
  function walk(at: number, held: boolean, ceiling: number): boolean {
    const step = steps[at];
    if (!step) return held;
    const together = isNightmareStep(step);
    let behind = held;
    step.scenarios.forEach((scenarioId, quest) => {
      // A quest that is Coming later is open to no one and holds no one.
      if (coming[at]![quest]) {
        locked[at]![quest] = false;
        return;
      }
      locked[at]![quest] = together ? held : behind;
      const from = dealtFrom.get(questKey(scenarioId, together));
      won[at]![quest] = !locked[at]![quest] && from !== undefined && from <= ceiling;
      if (!won[at]![quest]) behind = true;
    });
    return behind;
  }
  const isUndone = (at: number): boolean => won[at]!.some((one, quest) => !one && !coming[at]![quest]);
  const passed = (at: number): boolean => !setAside[at] && at < reach;
  // The held steps, one after the other. A win was dealt from the step of its quest (the pool of the current step).
  let held = false;
  steps.forEach((_, at) => {
    if (setAside[at] || passed(at)) return;
    held = walk(at, held, at);
  });
  const heldAt = steps.findIndex((_, at) => !setAside[at] && !passed(at) && isUndone(at));
  const lastAt = steps.length - 1;
  const currentAt = heldAt < 0 ? lastAt : heldAt;
  // The steps the player left behind: a quest of one is open when every held step before it is won, and its own step's earlier quests too. A win was dealt from a step the player had reached.
  steps.forEach((_, at) => {
    if (!skippedByPlayer[at] && !passed(at)) return;
    walk(at, steps.some((__, other) => other < at && !setAside[other] && !passed(other) && isUndone(other)), currentAt);
  });
  const progress: StepProgress[] = steps.map((step, at) => {
    const stateOf = (): StepState => {
      if (beforeStart[at]) return "skipped";
      if (coming[at]!.every(Boolean)) return "coming";
      if (!isUndone(at)) return "won";
      if (skippedByPlayer[at]) return "skipped";
      return passed(at) || at === heldAt ? "open" : "locked";
    };
    const quests = step.scenarios.map((scenarioId, quest) => ({ scenarioId, won: won[at]![quest] === true, locked: locked[at]![quest] === true, coming: coming[at]![quest] === true, win: won[at]![quest] === true ? (wonAs.get(questKey(scenarioId, isNightmareStep(step))) ?? null) : null }));
    return { step, state: stateOf(), quests };
  });
  const current = heldAt < 0 ? null : (steps[heldAt]?.id ?? null);
  const currentQuest = heldAt < 0 ? null : (progress[heldAt]?.quests.find((quest) => !quest.won && !quest.coming)?.scenarioId ?? null);
  const currentNightmare = heldAt >= 0 && steps[heldAt]?.nightmare === true;
  return { steps: progress, current, currentQuest, currentNightmare, poolStep: steps[currentAt]?.id ?? "" };
}

/** The quest of a scenario in its own step, or in its Nightmare step. */
export function questOf(progress: ProgressionProgress, scenarioId: string, nightmare: boolean): QuestProgress | undefined {
  return progress.steps.filter((one) => isNightmareStep(one.step) === nightmare).flatMap((one) => one.quests).find((one) => one.scenarioId === scenarioId);
}

const isOpen = (quest: QuestProgress | undefined): boolean => quest !== undefined && !quest.locked && !quest.coming;

/** The difficulties a quest offers: none for a quest that is locked or not in the progression; Easy and Normal for an open quest; Nightmare too on a quest already won, since a Nightmare
 * deck came out years after its quest, and on the quest of a Nightmare step the player has reached. The caller drops Nightmare where the scenario has no playable deck. */
export function difficultiesOf(progress: ProgressionProgress, scenarioId: string): Difficulty[] {
  const own = questOf(progress, scenarioId, false);
  const ordinary = isOpen(own);
  const nightmare = (ordinary && own?.won === true) || isOpen(questOf(progress, scenarioId, true));
  return DIFFICULTIES.filter((difficulty) => (difficulty === "Nightmare" ? nightmare : ordinary));
}

/** What a deal from the progression is stamped with and held to: the tag the run keeps and the pool of its step, or null for a quest the progression does not offer now (locked, unknown, or before its start). */
export function dealOf(progression: Progression, path: ProgressionPath, progress: ProgressionProgress, scenarioId: string, fanMade: boolean = false): { tag: ProgressionTag; pool: ReadonlySet<string> } | null {
  if (difficultiesOf(progress, scenarioId).length === 0) return null;
  return { tag: { id: progression.id, step: progress.poolStep }, pool: new Set(poolOf(path, progress.poolStep, choicesOf(progression, fanMade))) };
}

/** A place a quest was won other than the progression: a campaign (its id) or a game from the Scenarios tab. */
export type WonPlace = { kind: "campaign"; campaignId: string } | { kind: "standalone" };

/** The other places a won run of the scenario came from, each once, in the order of the runs: "Also won in" on the Release order screen. A run that carries this progression's tag is the
 * progression's own and is left out. With `nightmare`, for the quest of a Nightmare step, only the wins at Nightmare are read. */
export function alsoWonIn(runs: readonly JudgedRun[], scenarioId: string, progressionId: string, nightmare: boolean = false): WonPlace[] {
  const out: WonPlace[] = [];
  for (const { run, setup } of runs) {
    if (run.scenarioId !== scenarioId || run.result !== "won" || setup?.progression?.id === progressionId || (nightmare && setup?.difficulty !== "Nightmare")) continue;
    const place: WonPlace = run.kind === "campaign" && run.campaignId !== null ? { kind: "campaign", campaignId: run.campaignId } : { kind: "standalone" };
    if (!out.some((one) => one.kind === place.kind && (one.kind !== "campaign" || (place.kind === "campaign" && one.campaignId === place.campaignId)))) out.push(place);
  }
  return out;
}

/** What a progression's journey shows on the hub: the current step and quest and the steps done against the steps it has. A skipped step is neither done nor counted; one skipped and later won is both. */
export type JourneySummary = { step: ProgressionStep | null; scenarioId: string | null; nightmare: boolean; done: number; total: number };

export function summaryOf(progress: ProgressionProgress): JourneySummary {
  const counted = progress.steps.filter((one) => one.state !== "skipped" && one.state !== "coming");
  const step = progress.steps.find((one) => one.step.id === progress.current)?.step ?? null;
  return { step, scenarioId: progress.currentQuest, nightmare: progress.currentNightmare, done: counted.filter((one) => one.state === "won").length, total: counted.length };
}
