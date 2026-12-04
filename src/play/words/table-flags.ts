// Rules: rr.framework-steps (data/rules/entries.json). The table flags a card sets that change the round's order or a number the player
// cannot see on a card (a modifier of "table", rules/families/encounter addTableModifier), in the table's words: the record renderer words a flag
// instruction with them (instruction.ts), the quest advance screen lists the ones its stage set as it was revealed (readouts/quest-advance.ts), and the
// last move's line tells a phase a flag skipped (store/skip-beats.ts). Pure: the engine decides each flag; this only names it.
import type { Modifier } from "../../rules/core/state.ts";

/** The round's phase each skip flag leaves out (rules/engine/machine.ts, rules/windows/pass.ts), by its stat. */
export const SKIPPED_PHASE: Readonly<Record<string, string>> = {
  skipPlanning: "Planning",
  skipQuestPhase: "Quest",
  skipTravel: "Travel",
  skipEncounter: "Encounter",
  skipCombat: "Combat",
};

/** What the round's flags do, as the card says it, lower case, by their stat: the record renderer's words for them. A skip of a phase not named here is "skip the <phase> phase". */
export const FLAG_PHRASES: Readonly<Record<string, string>> = {
  skipPlanning: "skip the planning phase",
  skipDraw: "skip the draw cards step",
  noCollect: "collect no resources this round",
};

// The flags the screen also names that the renderer words with the stat they change (instruction.ts, ModifyStat).
const SCREEN_PHRASES: Readonly<Record<string, string>> = { engagementCostZero: "reduce each enemy's engagement cost to 0" };

/** A table flag in words, sentence case ("Skip the travel phase this round"), or null for a flag with none. A phase skip says "this round" when it ends with the round. */
export function flagWords(modifier: Pick<Modifier, "stat" | "until">): string | null {
  const phase = SKIPPED_PHASE[modifier.stat];
  const said = FLAG_PHRASES[modifier.stat] ?? SCREEN_PHRASES[modifier.stat] ?? (phase == null ? null : `skip the ${phase.toLowerCase()} phase${modifier.until === "endOfRound" ? " this round" : ""}`);
  return said == null ? null : `${said[0]?.toUpperCase() ?? ""}${said.slice(1)}`;
}
