// The Resolution's and the standalone outcome's words in English (docs/design-system.md, Resolution and standalone outcome): the title, the score tiles, the buttons, the details under the
// outcome and the phrases of a carry-over. What the campaign layer builds (a Resolution's choices and their consequences, the loss reason, the details' lines) and the card names stay as the
// data gives them. The Italian entry is in it/resolution.ts.
import type { Word } from "../types.ts";

export const resolution = {
  // The title over the scenario's name.
  resVictory: "Victory",
  resDefeat: "Defeat",
  resTheEnd: "The end",

  // The Resolution.
  resLostConsequence: "Scenario lost. Nothing goes in the log.",
  resBackToPath: "Back to path",
  resNotOver: "The scenario is not over yet.",
  resNoScenario: "No scenario is open.",
  resEndedAll: "Every player fell. The scenario ends here, and the campaign goes on.",
  resConfirm: "Confirm",
  resFinishCampaign: "Finish the campaign",
  resAnswered: (seat: number, words: string) => `Player ${seat}: ${words}`,
  resUndo: "Undo last move",

  // The score tiles and the details under the outcome.
  resScore: "Score",
  resRounds: "Rounds",
  resVictoryPoints: "Victory points",
  resThreatBoth: "Threat, both",
  resFinalThreat: "Final threat",
  resLowerBetter: "Lower score is better.",
  resScoreAdds: "How the score adds up",
  resVictoryDisplay: "Victory display",

  // The standalone outcome.
  outcomeNotOpen: "This game is not open.",
  outcomeNotOver: "The game is not over yet.",
  outcomePlayAgain: "Play again",
  outcomeLostRounds: (count: number) => `${count} ${count === 1 ? "round" : "rounds"} completed.`,
  outcomeScoreLine: (score: number) => `Score ${score}. Lower is better.`,
  outcomeWonLine: (rounds: number, points: number) => `${rounds} completed ${rounds === 1 ? "round" : "rounds"} · ${points} ${points === 1 ? "victory point" : "victory points"}`,

  // The campaign's end, as the Resolution and the path word it around the campaign card's printed line.
  endWonWithLine: (name: string, line: string) => `${name} won. ${line}`,
  endWon: (name: string) => `${name} won.`,
  endLostWithLine: (name: string, line: string) => `${name} lost. ${line}`,
  endComplete: (name: string, scenarios: number) => `${name} is complete: ${scenarios} of ${scenarios} scenarios won.`,

  // The cards a Resolution keeps for the next campaign: the phrases the campaign setup and the path read them with.
  carryAnd: "and",
  carryPerPlayerBefore: "a ",
  carryPerPlayerAfter: " for each player",
  carryCopiesBefore: (count: number) => `${count} copies of `,
  carryHeroes: (count: number) => `${count} ${count === 1 ? "hero" : "heroes"}`,
  carryFallenHeroes: (count: number) => `${count} ${count === 1 ? "fallen hero" : "fallen heroes"}`,
  carryCaptives: (count: number) => `${count} ${count === 1 ? "captive" : "captives"}`,
  carryPoolCards: (count: number) => `${count} ${count === 1 ? "card in the pool" : "cards in the pool"}`,
  carryEnemies: (count: number) => `${count} ${count === 1 ? "enemy under The Black Gate" : "enemies under The Black Gate"}`,
  carryPenalty: (signed: string) => `a ${signed} threat penalty`,
  carryPenalties: (words: string) => `threat penalties (${words})`,
  carryEmptyLog: "an empty log",
  carryWaits: (names: string, many: boolean) => `${names} ${many ? "wait" : "waits"} for your next campaign.`,
} satisfies Record<string, Word>;
