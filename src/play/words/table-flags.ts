// Rules: rr.framework-steps (data/rules/entries.json). The table flags a card sets that change the round's order or a number the player
// cannot see on a card (a modifier of "table", rules/families/encounter addTableModifier), in the table's words: the quest advance screen lists
// the ones its stage set as it was revealed (readouts/quest-advance.ts), and the last move's line tells a phase a flag skipped (store/skip-beats.ts).
// Pure: the engine decides each flag; this only names it.
import type { Modifier } from "../../rules/core/state.ts";

/** The round's phase each skip flag leaves out (rules/engine/machine.ts, rules/windows/pass.ts), by its stat. */
export const SKIPPED_PHASE: Readonly<Record<string, string>> = {
  skipPlanning: "Planning",
  skipQuestPhase: "Quest",
  skipTravel: "Travel",
  skipEncounter: "Encounter",
  skipCombat: "Combat",
};

// What the other flags with words do, by their stat. A flag not named here or in SKIPPED_PHASE is left out of the list.
const FLAG_WORDS: Readonly<Record<string, string>> = {
  skipDraw: "Skips the draw cards step",
  noCollect: "Heroes do not collect resources",
  engagementCostZero: "Sets each enemy's engagement cost to 0",
};

/** A table flag in words ("Skips the travel phase this round"), or null for a flag with none. A skip says "this round" when it ends with the round. */
export function flagWords(modifier: Pick<Modifier, "stat" | "until">): string | null {
  const phase = SKIPPED_PHASE[modifier.stat];
  if (phase == null) return FLAG_WORDS[modifier.stat] ?? null;
  return `Skips the ${phase.toLowerCase()} phase${modifier.until === "endOfRound" ? " this round" : ""}`;
}
