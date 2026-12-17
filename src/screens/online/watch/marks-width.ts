// The width the top bar keeps for the spectators' marks and the Chat pill beside the menu button, in points at Medium. A mark's width is counted from its words at label size (about 6.6 points a letter) with its 10 point
// padding each side and a 6 point gap, so the rail and the dials make room before the marks draw. Pure.
import { CHAT_PILL } from "../../../play/chrome/top-bar-layout";
import { spectatorCount } from "./words";
import { wordsNow } from "../../../ui/words";

const LETTER = 6.6;
const PAD = 20;
const GAP = 6;
// The gap between the menu button and what stands left of it (the bar's own).
const TRAIL_GAP = 8;

const markWidth = (word: string): number => Math.ceil(word.length * LETTER + PAD);

/** The width of the marks, 0 when there are none. */
export function marksWidth(watching: boolean, spectators: number): number {
  const words = [...(watching ? [wordsNow().onWtWatchingMark] : []), ...(spectators > 0 ? [spectatorCount(spectators, wordsNow())] : [])];
  return words.length === 0 ? 0 : words.reduce((sum, word) => sum + markWidth(word), 0) + GAP * (words.length - 1);
}

/** The width of what stands beside the menu button: the turn mark (`turn`, its own width, 0 for none), the spectators' marks and the Chat pill, each with the gap to its neighbour. `pill` is whether the Chat pill shows. */
export function trailWidth(watching: boolean, spectators: number, pill: boolean, turn = 0): number {
  const marks = marksWidth(watching, spectators);
  return (turn > 0 ? turn + TRAIL_GAP : 0) + (marks > 0 ? marks + TRAIL_GAP : 0) + (pill ? CHAT_PILL + TRAIL_GAP : 0);
}
