// Which of the table's replaced pictures may be disposed after a commit (table-images.canvaskit.ts). Pure, so a test reads it.

/**
 * `retired` split by whether the committed map (`drawn`) still draws the picture: one replaced after that map was announced is in it until the
 * next one is committed, so it is kept for that commit.
 */
export function splitRetired<T>(retired: readonly T[], drawn: ReadonlyMap<string, T>): { done: T[]; kept: T[] } {
  const still = new Set(drawn.values());
  return { done: retired.filter((image) => !still.has(image)), kept: retired.filter((image) => still.has(image)) };
}
