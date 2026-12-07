// Whether the Pauses panel is open over the table (play/chrome/pauses-panel.tsx draws it; docs/design-system-table.md, Pauses and Always use). The table menu's row, the top
// bar's button and, on the web, the S key open it.
import { createStore } from "zustand/vanilla";

export type Flag = { open: boolean; set: (open: boolean) => void };
export const flag = () => createStore<Flag>()((set) => ({ open: false, set: (open) => set({ open }) }));

export const stopsPanel = flag();
