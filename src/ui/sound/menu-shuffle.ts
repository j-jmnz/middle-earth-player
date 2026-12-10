// Shuffle menu music (docs/design-system-table.md, Sound; user request, 2026-12-09): with the setting on, each tab and menu section
// plays a calm loop drawn at random from the bundled ones in place of the menu's loop, never a combat loop (CALM_LOOPS, music-map.ts).
// Moving within a section keeps its loop; entering another draws again, and so does the loop's end (music.ts, advanceShuffle), never
// the loop heard just before, so each draw is heard as a change.
import type { MusicLoop } from "./music-map.ts";

/** A loop drawn from `loops` that is not `previous`, or `previous` itself when it is the only one; null when there are none. */
export function shuffleLoop(loops: readonly MusicLoop[], previous: MusicLoop | null, random: () => number = Math.random): MusicLoop | null {
  const choices = loops.length > 1 ? loops.filter((loop) => loop !== previous) : loops;
  if (choices.length === 0) return null;
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))] ?? null;
}
