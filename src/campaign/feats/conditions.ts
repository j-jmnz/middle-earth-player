// A feat's condition as data (docs/brief.md, Feats; docs/architecture.md, Run facts): a small closed set of forms, never free code.
// The judge (judge.ts) reads a form and `pnpm feats render` (render.ts) prints it as English, which a test holds equal to the feat's description, so the words and the logic cannot drift.
// A condition reads a run, the facts the run keeps, the heroes' printed traits and spheres, and the campaign logs. It names no date and nothing a feat unlocks. Pure.

/** A test of one run. A check that needs a fact the run does not have (a back-filled run, a rebased game) fails. */
export type Check =
  // Any finished game, won or lost.
  | { check: "finished" }
  // The run is a win: a won result that did not end in the last player's fall.
  | { check: "won" }
  | { check: "difficulty"; is: "Nightmare" }
  // A seat dealt a deck that is not one pre-built deck unchanged.
  | { check: "notPrebuilt" }
  // The scenario is the first of a campaign of the set.
  | { check: "firstOfCampaign" }
  | { check: "rounds"; atMost: number }
  // Every seat's final threat at most / some seat's final threat at least.
  | { check: "threatEach"; atMost: number }
  | { check: "threatAny"; atLeast: number }
  // No character of the players' (hero or ally) destroyed / no hero destroyed.
  | { check: "noCharacterLost" }
  | { check: "noHeroLost" }
  // The heroes left in play at the end, in all.
  | { check: "heroesLeft"; exactly: number }
  // Every hero of the game has the sphere / has the trait (two heroes or more), and the heroes of one sphere only.
  | { check: "heroesOnlySphere"; sphere: string }
  | { check: "heroesOnlyTrait"; trait: string }
  | { check: "oneSphere" }
  // The heroes include one named so for each name.
  | { check: "heroesNamed"; names: readonly string[] }
  // At least `min` heroes carry one trait in common.
  | { check: "sharedTrait"; min: number }
  // A quest succeeded with exactly this many characters committed.
  | { check: "committed"; exactly: number }
  | { check: "fact"; fact: CountFact; atLeast: number }
  | { check: "coveredEveryPlayer" }
  // The game was played online: this device played one seat and another player the other.
  | { check: "online" }
  // The heroes of the two players share no sphere / every hero of both players carries one trait in common.
  | { check: "noSharedSphere" }
  | { check: "traitOfAll" }
  // The two final threats are at most this far apart, and each player has exactly this many heroes left in play.
  | { check: "threatGap"; atMost: number }
  | { check: "heroesLeftEach"; exactly: number }
  // The game was dealt from a progression / its quest is one of an optional step / its quest comes after the first cycle and every card brought is printed in the Core Set.
  | { check: "progression" }
  | { check: "optionalStep" }
  | { check: "coreSetLater" }
  // An enemy of this trait was in play at the end.
  | { check: "endTrait"; trait: string };

/** The numeric facts of a run's play (PlayFacts, run-facts/play-facts.ts) that a check reads at least so much. */
export type CountFact = "bestMargin" | "mostAttackers" | "mostInCombat" | "cleanMost" | "explored" | "biggestAttack";

export type Condition =
  // A test of one run: the first run that passes every check earns it.
  | { form: "run"; checks: readonly Check[] }
  // A count of distinct runs, decks, heroes (by name) or scenarios among the runs that pass every check. `multiplier` is the count.
  | { form: "count"; of: "runs" | "decks" | "heroes" | "scenarios"; checks: readonly Check[] }
  // The enemies of a printed trait destroyed, summed over every game. `multiplier` is the count.
  | { form: "destroy"; trait: string }
  // A win compared with the earlier runs of the same scenario.
  | { form: "earlier"; relation: "lostBefore" | "betterScore" | "otherHeroes" | "sameHeroesNormalAndNightmare" | "lostBeforeInProgression" }
  // Scenarios won: one of each group, every one of a group, or every one of the set; the Nightmare ones only when `nightmare`.
  | { form: "cover"; scope: "eachGroup" | "oneGroup" | "set"; groups: "cycles" | "cyclesAndCampaigns"; nightmare: boolean }
  // A test of a campaign's log: any campaign, every campaign of the set, or the listed ones.
  | { form: "log"; test: "completed" | "noFallen" | "sameHeroes"; campaigns: "any" | "all" | { ids: readonly string[]; label: string } }
  // Every achievement of one printed list earned (the lists are the printed ones, a later section).
  | { form: "printedList" }
  // The quests won in progressions: every quest of the set's steps in one progression (the Saga Expansions aside), or every quest of `steps` steps that hold three.
  | { form: "path"; test: "whole" }
  | { form: "path"; test: "threeQuestSteps"; steps: number }
  // Every other feat of a family, or of the feat's whole set.
  | { form: "all"; of: AllOf };

/** What an all-of feat reads: a family, or its own set. */
export type AllOf = "slayer" | "kindred" | "progression" | "multiplayer" | "set";
