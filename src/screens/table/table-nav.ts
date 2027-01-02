// Where a table's menu and Back lead, as its route says it (the campaign's, a standalone game's, an online table's).
import type { Href } from "expo-router";

/** Where the table's chrome leads: back to the screen the game belongs to, the outcome screen, and the booklet. */
export type TableNav = {
  backLabel: string;
  backAccessibilityLabel: string;
  back: Href;
  outcome: Href;
  // Null for a scenario with no booklet (a cycle's): the menu has no Booklet row.
  booklet: { id: string; page?: string } | null;
  // The menu's first line for a game dealt for a progression: its name and the step ("Progression 2 · Khazad-dûm").
  heading?: string;
  // An online table (src/play/chrome/table-menu-items.ts, MenuNav): the Open hands option as it is now, the Spectators row's label (a seat) and the mark of a spectator's device.
  online?: true;
  hands?: boolean;
  spectators?: string;
  watching?: true;
  // What Back and the menu's Leave do instead of going back at once (an online table in play asks first, leave-sheet.tsx).
  leave?: () => void;
  // The menu's Restart (a local table only): resigns the game and deals it again. A table without it has no Restart row.
  restart?: () => void;
};
