// What the outcome screen of a standalone game says when the game was dealt for a progression (docs/design-system.md, Resolution and standalone outcome): whether the win counts, the next quest, the next
// step with its new cards when the win finished a step, and the lines that follow a loss on Normal or a campaign that holds the quest. Pure over run rows: the game's own run is `pending` until the screen is left.
import type { Difficulty } from "../../catalog/scenario-data";
import { coreCampaignStep } from "../../campaign/progression/bonus";
import { questOf, runCounts, stepOfWin, type JudgedRun, type Playable, type ProgressionProgress } from "../../campaign/progression/judge";
import { choicesOf, openedSteps } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import { progressionProgress } from "./progress";

/** The new player cards of a step: up to a few by name, and how many more there are. */
export type NewCards = { names: readonly string[]; more: number };

/** How many cards are named in the outcome before "and N more". */
export const NAMED_CARDS = 3;

/** The step that comes next: its name, its new cards and the packs the pool opens on to add them (none for a step that opens no pack). */
export type OutcomeStep = { name: string; cards: NewCards; packs: readonly string[] };

export type ProgressionOutcome = {
  /** The win counts: its quest is won for the progression. The name of the step it counts for (`stepOfWin`). */
  counted: { stepName: string } | null;
  /** The quest the next action plays: the first one still to win, or null once every step is won. Only after a win that counts. */
  next: { scenarioId: string; nightmare: boolean } | null;
  /** A quest won again at Nightmare before its Nightmare step is reached: it counts there later. The name of that step; null for any other game. */
  later: { stepName: string } | null;
  /** The win finished its step: the step that comes next, with its new cards; null when no step follows. Null when the win did not finish a step. */
  stepDone: { stepName: string; following: OutcomeStep | null } | null;
  /** A win that counts while a campaign the player has holds the quest: one line says that campaign does not change. */
  campaign: boolean;
  /** This win completes the five quests of the campaign offered as a bonus: one line says where to find it, at the step of that name on the Release order. */
  bonus: { stepName: string } | null;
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
  newCards: (packs: readonly string[]) => NewCards;
  /** The quests of the campaign the progression offers as a bonus (`CORE_CAMPAIGN`). */
  campaignQuests: readonly string[];
  /** What the app deals (the default), or a test's own. */
  playable?: Playable;
};

const stepStateOf = (progress: ProgressionProgress, stepId: string) => progress.steps.find((one) => one.step.id === stepId)?.state;

export function progressionOutcome(input: OutcomeInput): ProgressionOutcome {
  const { progression, path, scenarioId, result, difficulty } = input;
  const before = progressionProgress(progression, path, input.wins, input.fanMade, input.playable);
  const after = input.pending ? progressionProgress(progression, path, [...input.wins, input.pending], input.fanMade, input.playable) : before;
  const printedIn = stepOfWin(path.steps, scenarioId, difficulty);
  const quest = after.steps.find((one) => one.step.id === printedIn?.id)?.quests.find((one) => one.scenarioId === scenarioId);
  // The judge decides what counts: a Nightmare win only where the path has a Nightmare step for it, a win of a quest the progression does not hold counts for nothing, and the game's own run, not written yet, is read as the judge reads every run.
  const ownCounts = input.pending === null || runCounts(input.pending, progression, path, input.fanMade);
  const counts = result === "won" && ownCounts && quest?.won === true;
  const finished = counts && printedIn !== undefined && input.pending !== null && stepStateOf(before, printedIn.id) !== "won" && stepStateOf(after, printedIn.id) === "won";
  const startAt = path.steps.findIndex((one) => one.id === progression.start);
  // A Nightmare step before the progression's start is never reached, so a win says nothing of it.
  const ahead = printedIn?.nightmare === true && path.steps.indexOf(printedIn) >= startAt && after.steps.some((one) => one.step.id === printedIn.id);
  const later = result === "won" && !counts && ownCounts && ahead && printedIn && questOf(after, scenarioId, false)?.won === true ? { stepName: printedIn.name } : null;
  const following = after.current === null ? null : (path.steps.find((one) => one.id === after.current) ?? null);
  const opened = following ? (openedSteps(path, choicesOf(progression, input.fanMade)).find((one) => one.step.id === following.id)?.packs ?? []) : [];
  const bonusAt = counts && coreCampaignStep(before, input.campaignQuests) === null ? coreCampaignStep(after, input.campaignQuests) : null;
  const bonusStep = bonusAt === null ? undefined : path.steps.find((one) => one.id === bonusAt);
  return {
    counted: counts && printedIn ? { stepName: printedIn.name } : null,
    next: counts && after.currentQuest !== null ? { scenarioId: after.currentQuest, nightmare: after.currentNightmare } : null,
    later,
    stepDone: finished && printedIn ? { stepName: printedIn.name, following: following ? { name: following.name, cards: input.newCards(opened), packs: opened } : null } : null,
    campaign: counts && input.campaignOpen,
    bonus: bonusStep ? { stepName: bonusStep.name } : null,
    easyCounts: result === "lost" && difficulty === "Normal",
  };
}

/** The first cards of a step by name, heroes first, and the count of the rest. `cards` is in the order the pool lists them (by name). */
export function namedCards(cards: readonly { name: string; typeCode: string }[]): NewCards {
  const ordered = [...cards.filter((card) => card.typeCode === "hero"), ...cards.filter((card) => card.typeCode !== "hero")];
  return { names: ordered.slice(0, NAMED_CARDS).map((card) => card.name), more: Math.max(0, ordered.length - NAMED_CARDS) };
}
