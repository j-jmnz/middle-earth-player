// The win or loss sting of an ended game (docs/design-system-table.md, Sound). The screen that shows the result calls it, never a piece
// under it: a screen lays its title out again as the window changes size (one column or two panes, a phone turning from the table's
// landscape to portrait), and a piece that is built again would play the sting again.
import { useEffect, useRef } from "react";

import { quietMusic } from "../../ui/sound/music";
import { playSound } from "../../ui/sound/sound";

// The wait under a win or loss sting before the music fades back in.
const STING_MS = 5000;

/** Plays the sting once for this showing of the screen, when the result is first known. Null is no result, or an end that is neither (The Black Gate Opens): silent. */
export function useOutcomeSting(outcome: "won" | "lost" | null): void {
  const stung = useRef(false);
  useEffect(() => {
    if (stung.current || outcome === null) return;
    stung.current = true;
    quietMusic(STING_MS);
    playSound(outcome === "won" ? "dread.win" : "dread.loss");
  }, [outcome]);
}
