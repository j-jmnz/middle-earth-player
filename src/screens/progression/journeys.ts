// A progression as a journey on the Campaigns hub (docs/design-system.md, Campaigns (campaign list)): where it stands, how it is worded, and where it sits among the campaign saves.
// Pure: the hub draws it.
import { summaryOf, type ProgressionProgress } from "../../campaign/progression/judge";
import type { ProgressionStep } from "../../campaign/progression/schema";
import { seatLabel } from "../data/seats";
import type { Words } from "../../ui/words";

/** Where a progression stands: the current step (its place among the steps it walks) and quest (`nightmare`: of a Nightmare step), and the steps won against the steps it has. Null while every step is won. */
export type Standing = { step: ProgressionStep; stepNumber: number; scenarioId: string; nightmare: boolean; done: number; total: number };

export function standingOf(progress: ProgressionProgress): Standing | null {
  const at = progress.steps.findIndex((one) => one.step.id === progress.current);
  const found = progress.steps[at];
  if (!found || progress.currentQuest === null) return null;
  // The steps done and the steps there are: one definition, the judge's (a skipped step and one Coming later are in neither).
  const { done, total } = summaryOf(progress);
  return { step: found.step, stepNumber: at + 1, scenarioId: progress.currentQuest, nightmare: progress.currentNightmare, done, total };
}

/** An Other journeys row's second line: "Two-handed · Step 4 · Next: The Hunt for Gollum". The seats are left out before the first game. */
export function journeyLine(standing: Standing, questName: string, seats: 1 | 2 | null, w: Words): string {
  return seats === null ? w.progRowLineNoSeats({ step: standing.stepNumber, quest: questName }) : w.progRowLine({ seats: seatLabel(seats, w), step: standing.stepNumber, quest: questName });
}

/** What a screen reader hears for a progression's row or hero: its name, the step it is at and how many steps are won. */
export function journeySpoken(name: string, standing: Standing, w: Words): string {
  return w.progDescribe({ name, step: standing.stepNumber, done: standing.done, total: standing.total });
}

/** A hub entry: a campaign save or a progression, with when it was last written or dealt. */
export type HubEntry<S, P> = { kind: "campaign"; at: number; save: S } | { kind: "progression"; at: number; journey: P };

/**
 * The campaign saves (already in the hub's order: the one written last first) and the progressions (newest deal first) as one list, the journey played last first.
 * A campaign save before a progression it ties with, so a player with no progression sees the order the hub has always had.
 */
export function mergeJourneys<S, P extends { at: number }>(saves: readonly S[], writtenAt: (save: S) => number, journeys: readonly P[]): HubEntry<S, P>[] {
  const rest = [...journeys].sort((a, b) => b.at - a.at);
  const out: HubEntry<S, P>[] = [];
  let next = 0;
  for (const save of saves) {
    const at = writtenAt(save);
    while (next < rest.length && (rest[next] as P).at > at) {
      out.push({ kind: "progression", at: (rest[next] as P).at, journey: rest[next] as P });
      next += 1;
    }
    out.push({ kind: "campaign", at, save });
  }
  for (; next < rest.length; next += 1) out.push({ kind: "progression", at: (rest[next] as P).at, journey: rest[next] as P });
  return out;
}

/** Whether the list holds a journey of each kind: only then does each carry its kind over its name. */
export function bothKinds(entries: readonly { kind: string }[]): boolean {
  return entries.some((entry) => entry.kind === "campaign") && entries.some((entry) => entry.kind === "progression");
}
