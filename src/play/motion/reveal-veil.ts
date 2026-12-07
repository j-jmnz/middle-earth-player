// The darkness of the night veil under a revealed card (docs/design-system-table.md, Motion, Reveal), for the parts of the table screen the
// canvas does not draw: the header and the room above the rows. The canvas runs it on its card clock (card-motion.native.tsx, veilAt) and
// sets it here while the table shows; the screen's cover reads it on the UI thread (reveal-veil-cover.tsx).
import type { SharedValue } from "react-native-reanimated";
import { createStore } from "zustand/vanilla";

export const revealVeilStore = createStore<{ veil: SharedValue<number> | null }>()(() => ({ veil: null }));

/** Sets or clears the veil the cover reads. */
export function setRevealVeil(veil: SharedValue<number> | null): void {
  if (revealVeilStore.getState().veil !== veil) revealVeilStore.setState({ veil });
}
