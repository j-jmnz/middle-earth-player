// Whether the player is on a gamepad now (docs/design-system-table.md, Gamepad): the last input was a pad's, not a key's or the pointer's. The focus ring, the table's cursor and the buttons' names show only then,
// so a mouse, a touch or a keyboard player sees nothing new. One store for the page, read by many components; pad-loop.ts sets it. The page's `data-pad` attribute says the same to the stylesheet (page-styles.ts).
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

export const padStore = createStore<{ active: boolean }>()(() => ({ active: false }));

/** The attribute `<html>` carries while the pad is in use. */
export const PAD_ATTRIBUTE = "data-pad";

export const padActive = (): boolean => padStore.getState().active;

export function setPadActive(active: boolean): void {
  if (padStore.getState().active === active) return;
  // The attribute first, so a component that renders for the store reads a page that agrees.
  if (typeof document !== "undefined") document.documentElement.toggleAttribute(PAD_ATTRIBUTE, active);
  padStore.setState({ active });
}

export function usePadActive(): boolean {
  return useStore(padStore, (state) => state.active);
}
