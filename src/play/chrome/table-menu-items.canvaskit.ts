// The table menu's rows on the web and the desktop: the phone's table-menu-items.ts (metro.config.js serves this file in its place on the web platform only, and it
// imports the phone's by its own name), with Keyboard shortcuts before Table settings (`keys-open`; docs/design-system-table.md, Table menu). The row
// opens the list of the table's keys, as the ? key does (table-menu.canvaskit.tsx). The phone has no keys, so its menu has no such row.
import { wordsNow, type Words } from "../../ui/words/index.ts";
import { menuItems as phoneMenuItems, type MenuItem, type MenuItemId, type MenuNav } from "./table-menu-items";

export type { MenuItem, MenuItemId, MenuNav } from "./table-menu-items";

/** The web's own row id. The phone's MenuItemId does not name it, so the shared table never has to handle it; table-menu.canvaskit.tsx does. */
export const KEYS_ROW_ID = "keys";
export type WebRowId = typeof KEYS_ROW_ID;
type WebRow = Omit<MenuItem, "id"> & { id: WebRowId };

// Named for the list it opens: the gamepad's buttons while the pad is in use, which the web's menu says in `nav` (table-menu.canvaskit.tsx), so the phone's menu draws the row again when it changes.
function keysRow(w: Words, pad: boolean): WebRow {
  const label = pad ? w.padButtons : w.menuKeys;
  return { id: "keys", testID: "keys-open", label, accessibilityLabel: label, accessibilityHint: w.a11yKeysHint, icon: null };
}

/** The phone's rows with Keyboard shortcuts before Table settings, or before Copy game state, Restart, Resign and Leave the table when Table settings is left out. */
export function menuItems(nav: MenuNav & { pad?: boolean }, without?: readonly (MenuItemId | WebRowId)[], update?: string | null, setAside = 0, pauses?: string, w: Words = wordsNow()): readonly (MenuItem | WebRow)[] {
  const phoneWithout = without?.filter((id): id is MenuItemId => id !== KEYS_ROW_ID);
  const rows = phoneMenuItems(nav, phoneWithout, update, setAside, pauses, w);
  if (without?.includes(KEYS_ROW_ID)) return rows;
  const at = rows.findIndex((row) => row.id === "settings" || row.id === "debug" || row.id === "restart" || row.id === "resign" || row.id === "leave");
  const index = at < 0 ? rows.length : at;
  return [...rows.slice(0, index), keysRow(w, nav.pad === true), ...rows.slice(index)];
}
