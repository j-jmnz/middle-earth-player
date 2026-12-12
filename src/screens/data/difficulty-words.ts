// A difficulty by its stored word ("Easy", "Normal", "Nightmare") as the table of words says it: the briefing's switch and the lines that name the difficulty of a game. Pure.
import type { Difficulty } from "../../catalog/scenario-data";
import { wordsNow, type Words } from "../../ui/words";

export function difficultyWord(difficulty: Difficulty, w: Words = wordsNow()): string {
  return difficulty === "Easy" ? w.difficultyEasy : difficulty === "Normal" ? w.difficultyNormal : w.difficultyNightmare;
}

/** Each difficulty's word, for a `Segmented` over the difficulties. */
export function difficultyWords(w: Words): Record<Difficulty, string> {
  return { Easy: w.difficultyEasy, Normal: w.difficultyNormal, Nightmare: w.difficultyNightmare };
}
