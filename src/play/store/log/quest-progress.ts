// Rules: rr.step-3-4, emce.side-quests-in-play (data/rules/entries.json). Which progress of a round its quests made, for the Log's quest entry (log-entries.ts). Pure.
import type { RoundLog } from "./rounds.ts";

const QUEST_RULES: ReadonlySet<string> = new Set(["rr.step-3-4", "emce.side-quests-in-play"]);

/**
 * The indexes of the progress steps the quest step at `at` led to: what its resolution placed on the active location, the quest card and a side quest, in its own phase, up to the next quest.
 * A card can send some of it elsewhere under its own name (Searching the Island): that is counted while the quest still has some to place, and before a player's move or anything else happens.
 */
export function progressOfQuest({ steps, notes }: Pick<RoundLog, "steps" | "notes">, at: number): number[] {
  const quest = steps[at];
  if (quest?.kind !== "quest") return [];
  const phase = notes?.places[at]?.phase;
  let left = quest.willpower - quest.threat;
  let direct = true;
  const found: number[] = [];
  for (let next = at + 1; next < steps.length; next += 1) {
    const step = steps[next];
    if (!step || step.kind === "quest" || notes?.places[next]?.phase !== phase) break;
    if (step.kind === "push" || step.kind === "pop") continue;
    if (notes?.moves.some((move) => move.at > at && move.at <= next)) direct = false;
    if (step.kind !== "progress") {
      if (step.kind !== "destroy") direct = false;
      continue;
    }
    const ruled = "rule" in step.cause && QUEST_RULES.has(step.cause.rule);
    if (!ruled && !(direct && step.amount > 0 && step.amount <= left)) continue;
    found.push(next);
    left -= step.amount;
  }
  return found;
}
