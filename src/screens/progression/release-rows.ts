// The rows of the Release order screen and of the step picker (docs/design-system.md, Progression): the path's steps in order, each cycle or box under its own heading, each step with its
// state, its quests and its actions. Pure: the screen draws them. The judge (src/campaign/progression/judge.ts) says what is won and locked; this file only words and groups it.
import type { Difficulty } from "../../catalog/scenario-data";
import { coreCampaignStep } from "../../campaign/progression/bonus";
import { alsoWonIn, type JudgedRun, type ProgressionProgress, type StepProgress, type WonPlace } from "../../campaign/progression/judge";
import { choicesOf, openedSteps, stepsOf } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath, ProgressionStep } from "../../campaign/progression/schema";

/** What kind of product a step is, for the line under a locked step ("Adventure Pack · 1 new player card"). */
export type StepKind = "core" | "saga" | "deluxe" | "adventure" | "print" | "nightmare";

export function stepKind(step: ProgressionStep): StepKind {
  if (step.nightmare) return "nightmare";
  if (step.product === "Core Set") return "core";
  if (step.saga) return "saga";
  if (step.optional) return "print";
  return step.scenarios.length > 1 ? "deluxe" : "adventure";
}

/** How a quest stands: won here, the one the player can start, locked behind the quest before it, or not dealt by the app yet. */
export type QuestMark = "won" | "open" | "locked" | "coming";

export type QuestRow = {
  scenarioId: string;
  /** A quest of a Nightmare step: the screen plays it at Nightmare, and its test ids say so. */
  nightmare: boolean;
  /** The name a screen reader hears, which says "(Nightmare)" for the quest of a Nightmare step. */
  name: string;
  /** The name the step's card shows: its step already says Nightmare. */
  shown: string;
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
  /** The packs the player gets on reaching the step (`openedSteps`), and how many player cards they add. */
  newPacks: readonly string[];
  newCards: number;
  /** The quests of a step in play (open, won, or an optional step the player skipped); null for a step shown by its name alone (locked, or before the start). */
  quests: readonly QuestRow[] | null;
  /** The quest the step's primary plays: the open one of the current step. */
  playable: string | null;
  /** An optional step that is not won and not skipped: Skip is offered. */
  skippable: boolean;
  /** An optional step the player skipped and has not reached yet: "Return to it" is offered. */
  returnable: boolean;
  /** The step that offers the campaign of the five Core Set and Dark of Mirkwood quests, once all are won (`coreCampaignStep`). */
  bonus: boolean;
};

export type ReleaseItem = { kind: "group"; key: string; title: string; year: string } | { kind: "step"; key: string; row: StepRow };

export type ReleaseInput = {
  progression: Progression;
  path: ProgressionPath;
  progress: ProgressionProgress;
  /** Every won run (the judge's and the "Also won in" lines'). */
  wins: readonly JudgedRun[];
  scenarioName: (scenarioId: string, nightmare: boolean) => string;
  /** The heading of a cycle or box, from its campaign id. */
  groupName: (campaignId: string) => string;
  /** Whether fan-made content is on, as `progress` read it. */
  fanMade: boolean;
  /** The number of player cards the packs a step opens add. */
  newCards: (packs: readonly string[]) => number;
  /** The quests of the campaign the progression offers as a bonus (`CORE_CAMPAIGN`). */
  campaignQuests: readonly string[];
};

/** The heading of the run of steps a step starts: its cycle's or box's name; the Core Set is its own group (its campaign is the Revised Core Set's). */
const groupTitle = (step: ProgressionStep, groupName: (campaignId: string) => string): string => (step.product === "Core Set" ? step.name : groupName(step.campaign));

/**
 * The campaign a step is filed under in the list. An optional step (a print-on-demand scenario, a release of Nightmare decks) between two products of one cycle or box is filed under that
 * cycle, so its heading shows once; a run of optional steps, of any campaigns, is looked at as one. Any other step is filed under its own campaign.
 */
export function groupKeyOf(steps: readonly ProgressionStep[], at: number): string {
  const step = steps[at];
  if (!step) return "";
  if (!step.optional) return step.campaign;
  let from = at;
  while (from > 0 && steps[from - 1]?.optional) from -= 1;
  let to = at;
  while (to < steps.length - 1 && steps[to + 1]?.optional) to += 1;
  const before = steps[from - 1];
  const after = steps[to + 1];
  return before && after && before.campaign === after.campaign && before.campaign !== step.campaign ? before.campaign : step.campaign;
}

export const yearOf = (released: string): string => released.slice(0, 4);

function questRows(input: ReleaseInput, progress: StepProgress): QuestRow[] {
  const nightmare = progress.step.nightmare === true;
  return progress.quests.map((quest, at) => {
    const mark: QuestMark = quest.coming ? "coming" : quest.won ? "won" : quest.locked ? "locked" : "open";
    // The quests of a Nightmare step open together, so none of them names the one before it.
    const before = at > 0 && !nightmare ? progress.quests[at - 1] : undefined;
    return {
      scenarioId: quest.scenarioId,
      nightmare,
      name: input.scenarioName(quest.scenarioId, nightmare),
      shown: input.scenarioName(quest.scenarioId, false),
      mark,
      won: quest.win,
      // A quest locked at the head of a step waits on the quest before the step, which the screen does not name: only a later quest of a step in play says it.
      opensAfter: mark === "locked" && before ? input.scenarioName(before.scenarioId, false) : null,
      alsoWon: quest.won ? [] : alsoWonIn(input.wins, quest.scenarioId, input.progression.id, nightmare),
    };
  });
}

function stepRow(input: ReleaseInput, progress: StepProgress, newPacks: readonly string[], current: boolean, ahead: boolean, bonus: boolean): StepRow {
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
    newPacks,
    newCards: input.newCards(newPacks),
    quests,
    playable: open && current ? open.scenarioId : null,
    // Skip is for a step ahead of the player or the one they are at; a step they left behind is not skipped (it is played from its quest's own Play, and holds nothing).
    skippable: step.optional && (state === "locked" || (state === "open" && current)),
    // Return to it only for a skipped step still ahead of the current step: one behind it cannot be returned to without pulling the player back, and its quest has Play.
    returnable: skippedByPlayer && ahead,
    bonus,
  };
}

/** The list the screen draws: a heading for each run of steps of one cycle or box, and a row for each step, in path order. `currentAt` is the index of the current step's row, or -1 when every step is won. */
export function releaseItems(input: ReleaseInput): { items: ReleaseItem[]; currentAt: number } {
  const items: ReleaseItem[] = [];
  let currentAt = -1;
  let group: string | null = null;
  const currentStep = input.progress.steps.findIndex((one) => one.step.id === input.progress.current);
  const walked = input.progress.steps.map((one) => one.step);
  const bonusStep = coreCampaignStep(input.progress, input.campaignQuests);
  const opened = new Map(openedSteps(input.path, choicesOf(input.progression, input.fanMade)).map((one) => [one.step.id, one.packs]));
  for (const [at, progress] of input.progress.steps.entries()) {
    const { step } = progress;
    const key = groupKeyOf(walked, at);
    if (key !== group) {
      group = key;
      items.push({ kind: "group", key: `group:${step.id}`, title: groupTitle(step, input.groupName), year: yearOf(step.released) });
    }
    const current = step.id === input.progress.current;
    if (current) currentAt = items.length;
    items.push({ kind: "step", key: `step:${step.id}`, row: stepRow(input, progress, opened.get(step.id) ?? [], current, currentStep >= 0 && at > currentStep, step.id === bonusStep) });
  }
  return { items, currentAt };
}

/** The steps a new progression can begin at, as the picker lists them: the path's steps with the sagas on or off, each cycle or box under its heading. Fan-made steps only with `fanMade`. */
/** A row of the list of steps a progression can begin at: a heading for a cycle or box, or a step. */
export type StartItem = { kind: "group"; key: string; title: string; year: string } | { kind: "start"; key: string; step: ProgressionStep; year: string };

export function startItems(path: ProgressionPath, sagas: boolean, fanMade: boolean, groupName: (campaignId: string) => string): StartItem[] {
  const out: ({ kind: "group"; key: string; title: string; year: string } | { kind: "start"; key: string; step: ProgressionStep; year: string })[] = [];
  let group: string | null = null;
  const walked = stepsOf(path, { sagas, fanMade });
  for (const [at, step] of walked.entries()) {
    const key = groupKeyOf(walked, at);
    if (key !== group) {
      group = key;
      out.push({ kind: "group", key: `group:${step.id}`, title: groupTitle(step, groupName), year: yearOf(step.released) });
    }
    out.push({ kind: "start", key: `start:${step.id}`, step, year: yearOf(step.released) });
  }
  return out;
}
