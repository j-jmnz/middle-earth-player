// What the outcome screen of a standalone game says when the game was dealt for a progression (docs/design-system.md, Resolution and standalone outcome): whether the win counts, the next quest, the next
// step with its new cards when the win finished a step, and the lines that follow a loss on Normal or a campaign that holds the quest. Pure over run rows: the game's own run is `pending` until the screen is left.
import type { Difficulty } from "../../catalog/scenario-data";
import { countsAt, runCounts, type JudgedRun, type ProgressionProgress } from "../../campaign/progression/judge";
import { stepOfScenario } from "../../campaign/progression/paths";
import { packsBefore } from "../../campaign/progression/pool";
import { stepParam } from "./step-pick";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import { progressionProgress } from "./progress";

/** The new player cards of a step: up to a few by name, and how many more there are. */
export type NewCards = { names: readonly string[]; more: number };

/** How many cards are named in the outcome before "and N more". */
export const NAMED_CARDS = 3;

/** The step that comes next: its name, its new cards and the parameter the pool opens on them with (step-pick.ts). */
export type OutcomeStep = { name: string; cards: NewCards; pick: string };

export type ProgressionOutcome = {
  /** The win counts: its quest is won for the progression. The name of the step the quest is printed in. */
  counted: { stepName: string } | null;
  /** The quest the next action plays: the first one still to win, or null once every step is won. Only after a win that counts. */
  next: { scenarioId: string } | null;
  /** The win finished its step: the step that comes next, with its new cards; null when no step follows. Null when the win did not finish a step. */
  stepDone: { stepName: string; following: OutcomeStep | null } | null;
  /** A win that counts while a campaign the player has holds the quest: one line says that campaign does not change. */
  campaign: boolean;
  /** A loss on Normal: one line says that a win on Easy also counts. */
  easyCounts: boolean;
};

export type OutcomeInput = {
  progression: Progression;
  path: ProgressionPath;
  scenarioId: string;
  result: "won" | "lost";
  difficulty: Difficulty;
  /** Every won run written so far (the game's own is in it only once the screen was left). */
  wins: readonly JudgedRun[];
  /** The game's run, not written yet; null once it is written or while the game is not over. */
  pending: JudgedRun | null;
  fanMade: boolean;
  campaignOpen: boolean;
  /** The cards the packs of a step add to a pool that holds the packs `held`. */
  newCards: (packs: readonly string[], held: ReadonlySet<string>) => NewCards;
  /** The scenarios the app deals (the default), or a test's own. */
  playable?: (scenarioId: string) => boolean;
};

const stepStateOf = (progress: ProgressionProgress, stepId: string) => progress.steps.find((one) => one.step.id === stepId)?.state;

export function progressionOutcome(input: OutcomeInput): ProgressionOutcome {
  const { progression, path, scenarioId, result, difficulty } = input;
  const before = progressionProgress(progression, path, input.wins, input.fanMade, input.playable);
  const after = input.pending ? progressionProgress(progression, path, [...input.wins, input.pending], input.fanMade, input.playable) : before;
  const printedIn = stepOfScenario(path, scenarioId);
  const quest = after.steps.flatMap((one) => one.quests).find((one) => one.scenarioId === scenarioId);
  // The judge decides what counts: a Nightmare win never does, a win of a quest the progression does not hold counts for nothing, and the game's own run, not written yet, is read as the judge reads every run.
  const ownCounts = input.pending === null || runCounts(input.pending, progression, path, input.fanMade);
  const counts = result === "won" && countsAt(difficulty) && ownCounts && quest?.won === true && printedIn !== undefined;
  const finished = counts && printedIn !== undefined && input.pending !== null && stepStateOf(before, printedIn.id) !== "won" && stepStateOf(after, printedIn.id) === "won";
  const following = after.current === null ? null : (path.steps.find((one) => one.id === after.current) ?? null);
  return {
    counted: counts && printedIn ? { stepName: printedIn.name } : null,
    next: counts && after.currentQuest !== null ? { scenarioId: after.currentQuest } : null,
    stepDone: finished && printedIn ? { stepName: printedIn.name, following: following ? { name: following.name, cards: input.newCards(following.packs, packsBefore(path, following.id, { sagas: progression.sagas, fanMade: input.fanMade })), pick: stepParam(path.id, following.id, progression.sagas) } : null } : null,
    campaign: counts && input.campaignOpen,
    easyCounts: result === "lost" && difficulty === "Normal",
  };
}

/** The first cards of a step by name, heroes first, and the count of the rest. `cards` is in the order the pool lists them (by name). */
export function namedCards(cards: readonly { name: string; typeCode: string }[]): NewCards {
  const ordered = [...cards.filter((card) => card.typeCode === "hero"), ...cards.filter((card) => card.typeCode !== "hero")];
  return { names: ordered.slice(0, NAMED_CARDS).map((card) => card.name), more: Math.max(0, ordered.length - NAMED_CARDS) };
}
