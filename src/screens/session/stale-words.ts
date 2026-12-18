// The words of the sheet a table opens with when its game was dealt on other rules or other card data (docs/brief.md, Persistence and
// shipping). Nothing is written until the player chooses. Pure; each takes the words table a render reads (`w`), and code that speaks at event time gets the table of the moment.
import { wordsNow, type Words } from "../../ui/words";

export const staleStep = (w: Words = wordsNow()) => w.staleStep;
export const staleSentence = (w: Words = wordsNow()) => w.staleSentence;
/** The label over the lines of what changed. */
export const changesLabel = (w: Words = wordsNow()) => w.staleChanges;
/** How many lines of what changed the sheet shows before it says how many more there are. */
export const CHANGE_LINES = 3;
/** What changed under the game, at most CHANGE_LINES lines and then "and 2 more changes.". */
export function changeLines(changes: readonly string[] | undefined, w: Words = wordsNow()): string[] {
  const all = changes ?? [];
  if (all.length <= CHANGE_LINES) return [...all];
  return [...all.slice(0, CHANGE_LINES), w.staleMoreChanges({ count: all.length - CHANGE_LINES })];
}
export const continueNote = (w: Words = wordsNow()) => w.staleContinueNote;
/** What Continue does when the game has a checkpoint that passes the check: the table as it was at the start of the phase or when it was last left, and the moves since played on the new rules. */
export const checkpointNote = (w: Words = wordsNow()) => w.staleCheckpointNote;
/** What may still be lost when Continue rebases onto a checkpoint: the moves after it that the new rules play differently (their number is not known until the replay). */
export const checkpointLoss = (w: Words = wordsNow()) => w.staleCheckpointLoss;
/** What a checked replay found: the move the new rules first play differently, so Continue takes back that move and every move after it. */
export function takenBackNote(count: number, w: Words = wordsNow()): string {
  return w.staleTakenBack({ count });
}
export function restartNote(standalone: boolean, w: Words = wordsNow()): string {
  return w.staleRestartNote({ standalone });
}
/** The danger sentence Restart asks before it throws the game's moves away. */
export function restartAsk(moves: number, standalone: boolean, w: Words = wordsNow()): string {
  const lost = moves === 0 ? w.staleRestartNone : w.staleRestartMoves({ moves });
  return `${lost} ${w.staleKept({ standalone })}`;
}
export const staleClosed = (w: Words = wordsNow()) => w.staleClosed;
export const cannotContinue = (w: Words = wordsNow()) => w.staleCannotContinue;
export const cannotRestart = (w: Words = wordsNow()) => w.staleCannotRestart;
export const missingGame = (w: Words = wordsNow()) => w.staleMissingGame;
/** What the table says when the open game did not read at all and was dropped, for a campaign save and for a standalone game. */
export const droppedSave = (w: Words = wordsNow()) => w.staleDroppedSave;
export const droppedGame = (w: Words = wordsNow()) => w.staleDroppedGame;

/** What a failed deal says: the briefing's problems, or the plain sentence when it gave none. */
export function restartProblems(problems: readonly { message: string }[] | null): string {
  const text = (problems ?? []).map((problem) => problem.message).join(" ");
  return text || cannotRestart();
}

export type StaleChoice = { ok: true } | { ok: false; message: string };
