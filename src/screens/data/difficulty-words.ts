// A difficulty by its stored word ("Easy", "Normal", "Nightmare") as the table of words says it: the briefing's switch and the lines that name the difficulty of a game. Pure.
import { DIFFICULTIES, isHouseRule, startingResourceChoices, startingResourcesSchema, type Difficulty, type StartingResources } from "../../catalog/scenario-data";
import { wordsNow, type Words } from "../../ui/words";

export function difficultyWord(difficulty: Difficulty, w: Words = wordsNow()): string {
  return difficulty === "Easy" ? w.difficultyEasy : difficulty === "Normal" ? w.difficultyNormal : w.difficultyNightmare;
}

/** Each difficulty's word, for a `Segmented` over the difficulties. */
export function difficultyWords(w: Words): Record<Difficulty, string> {
  return { Easy: w.difficultyEasy, Normal: w.difficultyNormal, Nightmare: w.difficultyNightmare };
}

/** The difficulty of a game as every list says it: "Easy" as printed, "Easy, 3 resources each" with a house rule number (docs/brief.md, Core round). */
export function difficultyLine(difficulty: Difficulty, startingResources: StartingResources | undefined, w: Words = wordsNow()): string {
  const word = difficultyWord(difficulty, w);
  return startingResources !== undefined && isHouseRule(difficulty, startingResources) ? `${word}, ${w.startingResourcesOption({ count: startingResources })}` : word;
}

/** The parts of a line that names a game's difficulty: the difficulty line, then the "House rule" mark when the number is not the printed one. The caller joins the parts with its own separator. */
export function difficultyParts(difficulty: Difficulty, startingResources: StartingResources | undefined, w: Words = wordsNow()): string[] {
  return [difficultyLine(difficulty, startingResources, w), ...(isHouseRule(difficulty, startingResources) ? [w.houseRuleMark] : [])];
}

/** The parts that name the difficulty of an online table as a list or an invite says it: the room's own word as it is, and, when the table deals a house rule number the difficulty allows, the difficulty line with the number and the "House rule" mark (`difficultyParts`). A number the difficulty prints, or does not allow, is read as none. */
export function tableDifficultyParts(difficulty: string | null, count: number | undefined, w: Words = wordsNow()): string[] {
  if (difficulty === null) return [];
  const read = startingResourcesSchema.safeParse(count);
  if ((DIFFICULTIES as readonly string[]).includes(difficulty) && read.success && isHouseRule(difficulty as Difficulty, read.data) && startingResourceChoices(difficulty as Difficulty).includes(read.data)) return difficultyParts(difficulty as Difficulty, read.data, w);
  return [difficulty];
}
