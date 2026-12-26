// Rules: ltp.scoring, rr.scoring, faq.scoring, rr.step-3-4 (data/rules/entries.json). A round of the Log in figures, for the list of rounds: the quest, each player's threat, the
// heroes lost and the score a win there would give. Read from the round's steps and the tables it started and ended on (round-notes.ts). Pure.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";

import type { LogNames } from "./log.ts";
import type { RoundLog } from "./rounds.ts";

/** What the screens tell the Log of the score, which src/play does not count: the score a table would give if the game were won on it, and the score of the player's best win of the scenario. */
export type Scoring = { of: (state: ScenarioState) => number; best: () => number | null };

export type RoundFigures = {
  round: number;
  quests: readonly { willpower: number; threat: number }[];
  threats: readonly { seat: number; now: number }[];
  /** The heroes destroyed, by name. The score counts their threat cost. */
  lost: readonly string[];
  /** Null for a game that is over, or with no scoring. */
  score: number | null;
};

/** The figures of a round, or null for the Setup and for a list kept with no notes. `game`: the table now, which the round being played is read from. */
export function roundFigures(log: RoundLog, game: ScenarioState, names: Pick<LogNames, "card" | "typeOf">, scoring: Pick<Scoring, "of"> | null): RoundFigures | null {
  if (log.round === 0 || !log.notes?.start) return null;
  const table = log.notes.end ?? game;
  const quests = log.steps.flatMap((step) => (step.kind === "quest" ? [{ willpower: step.willpower, threat: step.threat }] : []));
  const threats = table.seats.slice(0, table.seatCount).map((seat, at) => ({ seat: at, now: seat.threat }));
  const lost = log.steps.flatMap((step) => (step.kind === "destroy" && names.typeOf?.(step.targetId) === "hero" ? [names.card(step.targetId)] : []));
  const over = table.lost || table.stageCleared;
  return { round: log.round, quests, threats, lost, score: scoring && !over ? scoring.of(table) : null };
}
