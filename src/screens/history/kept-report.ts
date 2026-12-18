// What the outcome of a game reopened from History shows past its result (docs/design-system.md, History): the details written with the result
// (campaign/report.ts), or for a game finished before they were kept, what its run kept (the heroes, the rounds and each final threat), and
// when it was played. A field the run never knew is left out, never invented. Pure.
import type { GameReport } from "../../campaign/report";
import type { RunRecord } from "../../campaign/runs";
import type { StandaloneResult } from "../../campaign/standalone";
import { wordsNow, type Words } from "../../ui/words";
import { playtimeWords, rebasedWords, runDate } from "./words";

/** The details of a finished game: the ones written with its result, else the run's, else null. */
export function keptReport(result: StandaloneResult, run: RunRecord | null, nameOf: (code: string) => string, w: Words = wordsNow()): GameReport | null {
  if (result.report) return result.report;
  if (!run) return null;
  const rounds = result.outcome === "won" ? result.score.rounds : result.rounds;
  return {
    ended: w.histKeptEnded({ won: result.outcome === "won", rounds }),
    stage: null,
    seats: run.heroes.map((heroes, index) => {
      const threat = run.threats?.[index];
      return {
        label: run.seatCount > 1 ? w.histPlayer({ seat: index + 1 }) : w.histYourHeroes,
        threat: threat == null ? "" : w.histThreatFinal({ threat }),
        heroes: heroes.map((code) => ({ name: nameOf(code), words: "", destroyed: false })),
      };
    }),
    victory: [],
    score: null,
    lossReason: null,
  };
}

/** "24 Oct 2026 · played 42 min · away 1 h 05 min": when the game was played and for how long, as its History card says it, or null when the run knew none of it. */
export function playedLine(run: RunRecord, w: Words = wordsNow()): string | null {
  const parts = [runDate(run, w), playtimeWords(run, w), rebasedWords(run, w)].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" · ") : null;
}
