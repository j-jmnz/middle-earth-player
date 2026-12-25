// The words the standalone screens show for a game: its status on the list and the lines of its outcome. Pure.
import { causeWords } from "../../campaign/runs";
import { standaloneStatus, unsettledOutcome, type ListedStandalone, type StandaloneResult } from "../../campaign/standalone";
import { difficultyParts } from "../data/difficulty-words";
import { seatLabel } from "../data/seats";
import { wordsNow, type Words } from "../../ui/words";


/** The game's line under its scenario name on the list: seats, difficulty, and how it stands. */
export function gameCaption(game: ListedStandalone, w: Words = wordsNow()): string {
  const parts = [seatLabel(game.seatCount, w), ...(game.loadout ? difficultyParts(game.loadout.difficulty, game.loadout.startingResources, w) : [])];
  return `${parts.join(" · ")} · ${statusWord(game, w)}`;
}

export function statusWord(game: ListedStandalone, w: Words = wordsNow()): string {
  switch (unsettledOutcome(game) ?? standaloneStatus(game)) {
    case "playing":
      return w.statusPlaying;
    case "needsChoice":
      return w.needsChoice;
    case "won":
      return game.result?.outcome === "won" ? w.statusWonScore({ score: game.result.score.score }) : w.statusWon;
    case "lost":
      return w.statusLost;
    case "dropped":
      return w.statusDropped;
  }
}

/** The lines under Victory or Defeat. A win shows the score and what made it (ltp.scoring); lower is better. A loss gives the engine's reason, or `reason` when the final game is at hand to say the cause of each elimination (rules/core/elimination-words.ts), and the completed rounds when no report under it says the round (`reported`). */
export function outcomeLines(result: StandaloneResult, reason?: string | null, w: Words = wordsNow(), reported = false): string[] {
  if (result.outcome === "lost") {
    const why = causeWords(reason ?? result.reason);
    return [...(why ? [why.endsWith(".") ? why : `${why}.`] : []), ...(reported ? [] : [w.outcomeLostRounds({ count: result.rounds })])];
  }
  const { score, rounds, victoryPoints } = result.score;
  return [w.outcomeScoreLine({ score }), w.outcomeWonLine({ rounds, points: victoryPoints })];
}
