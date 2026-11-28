// Whether the shortcut list is open over the table on the web and the desktop (the ? key; play/chrome/web/shortcut-sheet.tsx draws it, play/canvas/table-keys.ts
// keeps every other key from the table while it is open).
import { createStore } from "zustand/vanilla";

export const shortcutSheet = createStore<{ open: boolean; set: (open: boolean) => void }>()((set) => ({ open: false, set: (open) => set({ open }) }));
