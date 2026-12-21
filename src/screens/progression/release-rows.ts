// The rows of the Release order screen and of the step picker (docs/design-system.md, Progression): the path's steps in order, each cycle or box under its own heading, each step with its
// state, its quests and its actions. Pure: the screen draws them. The judge (src/campaign/progression/judge.ts) says what is won and locked; this file only words and groups it.
import type { Difficulty } from "../../catalog/scenario-data";
import { alsoWonIn, type JudgedRun, type ProgressionProgress, type StepProgress, type WonPlace } from "../../campaign/progression/judge";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath, ProgressionStep } from "../../campaign/progression/schema";

/** What kind of product a step is, for the line under a locked step ("Adventure Pack · 1 new player card"). */
export type StepKind = "core" | "saga" | "deluxe" | "adventure" | "print";

export function stepKind(step: ProgressionStep): StepKind {
  if (step.product === "Core Set") return "core";
  if (step.saga) return "saga";
  if (step.optional) return "print";
  return step.scenarios.length > 1 ? "deluxe" : "adventure";
}

/** How a quest stands: won here, the one the player can start, locked behind the quest before it, or not dealt by the app yet. */
export type QuestMark = "won" | "open" | "locked" | "coming";

export type QuestRow = {
  scenarioId: string;
  name: string;
  mark: QuestMark;
  /** The difficulty and seats of the win that counts, for "Won · Normal · True solo". */
  won: { difficulty: Difficulty; seats: number } | null;
  /** The name of the quest before it, for a locked quest ("Opens after ..."). */
  opensAfter: string | null;
  /** Where else the quest was won (a campaign, the Scenarios tab): said only on a quest not won here. */
  alsoWon: readonly WonPlace[];
};

export type StepRow = {
  step: ProgressionStep;
  state: StepProgress["state"];
  /** The step the player is at. */
  current: boolean;
  year: string;
  kind: StepKind;
  /** How many player cards its packs add. */
  newCards: number;
  /** The quests of a step in play (open, won, or an optional step the player skipped); null for a step shown by its name alone (locked, or before the start). */
  quests: readonly QuestRow[] | null;
  /** The quest the step's primary plays: the open one of the current step. */
  playable: string | null;
  /** An optional step that is not won and not skipped: Skip is offered. */
  skippable: boolean;
  /** An optional step the player skipped: "Return to it" is offered. */
  returnable: boolean;
};

export type ReleaseItem = { kind: "group"; key: string; title: string; year: string } | { kind: "step"; key: string; row: StepRow };

export type ReleaseInput = {
  progression: Progression;
  path: ProgressionPath;
  progress: ProgressionProgress;
  /** Every won run (the judge's and the "Also won in" lines'). */
  wins: readonly JudgedRun[];
  scenarioName: (scenarioId: string) => string;
  /** The heading of a cycle or box, from its campaign id. */
  groupName: (campaignId: string) => string;
  /** The number of player cards the packs of a step add. */
  newCards: (packs: readonly string[]) => number;
};

/** The heading of the run of steps a step starts: its cycle's or box's name; the Core Set is its own group (its campaign is the Revised Core Set's). */
const groupTitle = (step: ProgressionStep, groupName: (campaignId: string) => string): string => (step.product === "Core Set" ? step.name : groupName(step.campaign));

export const yearOf = (released: string): string => released.slice(0, 4);

/** The latest win of a quest that counts for the progression: its tag, a win at Easy or Normal. */
function winOf(wins: readonly JudgedRun[], progressionId: string, scenarioId: string): QuestRow["won"] {
  for (let at = wins.length - 1; at >= 0; at -= 1) {
    const read = wins[at];
    const setup = read?.setup;
    if (!read || !setup || read.run.scenarioId !== scenarioId || read.run.result !== "won" || setup.progression?.id !== progressionId || setup.difficulty === "Nightmare") continue;
    return { difficulty: setup.difficulty, seats: setup.seats.length };
  }
  return null;
}

function questRows(input: ReleaseInput, progress: StepProgress): QuestRow[] {
  return progress.quests.map((quest, at) => {
    const mark: QuestMark = quest.coming ? "coming" : quest.won ? "won" : quest.locked ? "locked" : "open";
    const before = at > 0 ? progress.quests[at - 1] : undefined;
    return {
      scenarioId: quest.scenarioId,
      name: input.scenarioName(quest.scenarioId),
      mark,
      won: quest.won ? winOf(input.wins, input.progression.id, quest.scenarioId) : null,
      // A quest locked at the head of a step waits on the quest before the step, which the screen does not name: only a later quest of a step in play says it.
      opensAfter: mark === "locked" && before ? input.scenarioName(before.scenarioId) : null,
      alsoWon: quest.won ? [] : alsoWonIn(input.wins, quest.scenarioId, input.progression.id),
    };
  });
}

function stepRow(input: ReleaseInput, progress: StepProgress, current: boolean): StepRow {
  const { step, state } = progress;
  const skippedByPlayer = step.optional && state === "skipped" && input.progression.skipped.includes(step.id);
  // A step the progression began after, or one the app does not deal yet, is shown by its name; a step in play, won, or skipped by the player shows its quests.
  const inPlay = state === "open" || state === "won" || skippedByPlayer;
  const quests = inPlay ? questRows(input, progress) : null;
  const open = quests?.find((quest) => quest.mark === "open");
  return {
    step,
    state,
    current,
    year: yearOf(step.released),
    kind: stepKind(step),
    newCards: input.newCards(step.packs),
    quests,
    playable: open && current ? open.scenarioId : null,
    skippable: step.optional && (state === "locked" || state === "open"),
    returnable: skippedByPlayer,
  };
}

/** The list the screen draws: a heading for each run of steps of one cycle or box, and a row for each step, in path order. `currentAt` is the index of the current step's row, or -1 when every step is won. */
export function releaseItems(input: ReleaseInput): { items: ReleaseItem[]; currentAt: number } {
  const items: ReleaseItem[] = [];
  let currentAt = -1;
  let group: string | null = null;
  for (const progress of input.progress.steps) {
    const { step } = progress;
    if (step.campaign !== group) {
      group = step.campaign;
      items.push({ kind: "group", key: `group:${step.id}`, title: groupTitle(step, input.groupName), year: yearOf(step.released) });
    }
    const current = step.id === input.progress.current;
    if (current) currentAt = items.length;
    items.push({ kind: "step", key: `step:${step.id}`, row: stepRow(input, progress, current) });
  }
  return { items, currentAt };
}

/** The steps a new progression can begin at, as the picker lists them: the path's steps with the sagas on or off, each cycle or box under its heading. Fan-made steps only with `fanMade`. */
export function startItems(path: ProgressionPath, sagas: boolean, fanMade: boolean, groupName: (campaignId: string) => string): ({ kind: "group"; key: string; title: string; year: string } | { kind: "start"; key: string; step: ProgressionStep; year: string })[] {
  const out: ({ kind: "group"; key: string; title: string; year: string } | { kind: "start"; key: string; step: ProgressionStep; year: string })[] = [];
  let group: string | null = null;
  for (const step of path.steps) {
    if ((step.saga && !sagas) || (step.origin !== undefined && !fanMade)) continue;
    if (step.campaign !== group) {
      group = step.campaign;
      out.push({ kind: "group", key: `group:${step.id}`, title: groupTitle(step, groupName), year: yearOf(step.released) });
    }
    out.push({ kind: "start", key: `start:${step.id}`, step, year: yearOf(step.released) });
  }
  return out;
}
