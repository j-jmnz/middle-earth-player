// The piece a player listens to from a list of pieces (docs/design-system.md, Settings), over the music that is on. The list's buttons read
// it to show which one plays, and music.ts plays it: once to its end, or until the player stops it or leaves the list.
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import type { MusicLoop } from "./music-map.ts";

export const musicPreview = createStore<{ loop: MusicLoop | null }>()(() => ({ loop: null }));

/** Plays a piece in place of the music that is on, or, with null, hands back to that music. */
export function previewMusic(loop: MusicLoop | null): void {
  if (musicPreview.getState().loop !== loop) musicPreview.setState({ loop });
}

/** Whether a piece plays from a list now. */
export function usePreviewing(loop: MusicLoop): boolean {
  return useStore(musicPreview, (state) => state.loop === loop);
}
