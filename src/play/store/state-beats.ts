// Rules: rr.quest-advancement, hrd.orcs-area, rr.victory (data/rules/entries.json). The banner groups of a moment that no engine step tells, read from the two states of an intent: the cards an Underworld location took (The Steward's Fear),
// the Orcs' advance (Race Across Harad), a player's return from stage 4B to stage 3B (Fog on the Barrow-downs), a claimed objective that left its hero for the encounter deck (Signs of Gollum, readouts/quest-reset.ts) and a phase a card skipped (skip-beats.ts) and the steeds that moved in Fire on the Eastemnet (readouts/eorl/steeds.ts). Pure; momentOf (store/outcome.ts) adds them to the groups its steps made.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

import { orcsBeats } from "../readouts/haradrim/orcs.ts";
import { returnLines } from "../readouts/standalone-scenarios/barrow-downs.ts";
import { BACK_TITLE } from "../readouts/standalone-scenarios/barrow-downs-words.ts";
import { stackTakes } from "../readouts/against-the-shadow/stewards-fear.ts";
import { UNDERWORLD_TITLE } from "../words/scenarios/against-the-shadow/stewards-fear.ts";
import { OBJECTIVE_BACK_TITLE, objectiveBackLines } from "../readouts/quest-reset.ts";
import { steedsBeats } from "../readouts/eorl/steeds.ts";
import { gapBeats } from "../readouts/eorl/gap.ts";
import { cavesBeats } from "../readouts/eorl/caves-beats.ts";
import { massingBeats, type BackOf } from "../readouts/eorl/massing.ts";
import { isenBeats } from "../readouts/eorl/isen-beats.ts";
import { nowFirstWords, tokenMoved } from "./first-player.ts";
import { skippedBy, skipWords } from "./skip-beats.ts";

type PlainLine = { text: string; mark: null };

/** A banner group: `firm` keeps its lines whole when the banner cuts the others'; `seen` is one the table shows, so only the full telling has it. */
export type StateGroup = { rank: number; title: string; tone: "good" | "bad" | "plain"; lines: PlainLine[]; firm?: true; seen?: true };

const plain = (texts: readonly string[]): PlainLine[] => texts.map((text) => ({ text, mark: null }));

/** The groups the two states tell: the Underworld's takes (rank 9), the Orcs' advance (rank 1, firm: it says the stage and the loss it can bring, so the cut never hides it), a return to stage 3B (rank 1), a claimed objective back in the encounter deck (rank 1, firm: it says why the quest deck may reset) and a phase a card skipped (rank 6, firm: a phase gone with no word looks like a fault, skip-beats.ts). */
export function stateBeats(before: ScenarioState, after: ScenarioState, nameOf: (cardId: string) => string, steps: readonly EngineStep[], backOf?: BackOf): StateGroup[] {
  const groups: StateGroup[] = [];
  const takes = stackTakes(before, after, nameOf);
  if (takes.length > 0) groups.push({ rank: 9, title: UNDERWORLD_TITLE, tone: "plain", lines: plain(takes) });
  for (const beat of orcsBeats(before, after, nameOf)) groups.push({ ...beat, lines: plain(beat.lines), firm: true });
  for (const text of returnLines(before, after, nameOf)) groups.push({ rank: 1, title: BACK_TITLE, tone: "good", lines: plain([text]) });
  const objectives = objectiveBackLines(before, after, nameOf);
  if (objectives.length > 0) groups.push({ rank: 1, title: OBJECTIVE_BACK_TITLE, tone: "bad", lines: plain(objectives), firm: true });
  for (const beat of steedsBeats(before, after, nameOf)) groups.push({ ...beat, lines: plain(beat.lines) });
  for (const beat of gapBeats(before, after, nameOf, steps)) groups.push({ ...beat, lines: plain(beat.lines) });
  for (const beat of cavesBeats(before, after, nameOf, steps)) groups.push({ ...beat, lines: plain(beat.lines) });
  for (const beat of massingBeats(before, after, nameOf, backOf)) groups.push({ ...beat, lines: plain(beat.lines) });
  for (const beat of isenBeats(before, after, nameOf, steps)) groups.push({ ...beat, lines: plain(beat.lines) });
  for (const skipped of skippedBy(before, after)) {
    const words = skipWords(skipped, nameOf);
    groups.push({ rank: 6, title: words.title, tone: "plain", lines: plain([words.line]), firm: true });
  }
  // The first player token moved: the dials show where it stands, so the last move's line leaves it out and a screen reader hears it.
  const first = tokenMoved(before, after);
  if (first != null) groups.push({ rank: 9, title: "", tone: "plain", lines: plain([nowFirstWords(first)]), firm: true, seen: true });
  return groups;
}
