// The win or loss sting of an ended game (docs/design-system-table.md, Sound). The screen that shows the result calls it, never a piece
// under it: a screen lays its title out again as the window changes size (one column or two panes), and a piece that is built again would
// play the sting again.
import { useEffect, useRef } from "react";

import type { ResolutionView } from "../../campaign/resolution-view";
import { quietMusic } from "../../ui/sound/music";
import { playSound } from "../../ui/sound/sound";

// The wait under a win or loss sting before the music fades back in.
const STING_MS = 5000;

/** What a result screen shows: a win, a loss, an end that is neither ("silent"), or no result (null). */
export type Sting = "won" | "lost" | "silent" | null;

/** The Resolution's: The Black Gate Opens ends with every player fallen, and Mount Doom with the ring kept loses the campaign; both are neither. */
export function resolutionSting(view: { kind: ResolutionView["kind"]; ended?: boolean; campaignEnd?: string | null }): Sting {
  if (view.kind === "lost") return "lost";
  if (view.kind === "playing") return null;
  return view.kind === "settled" && (view.ended === true || view.campaignEnd === "lost") ? "silent" : "won";
}

/** Plays the sting once for a result on this screen. A screen that goes back to no result (online: the other player takes the last move back) plays for the next one. */
export function useOutcomeSting(shown: Sting): void {
  const stung = useRef(false);
  useEffect(() => {
    if (shown === null) {
      stung.current = false;
      return;
    }
    if (stung.current) return;
    stung.current = true;
    if (shown === "silent") return;
    quietMusic(STING_MS);
    playSound(shown === "won" ? "dread.win" : "dread.loss");
  }, [shown]);
}
