// The table menu's rows on the web and the desktop: the phone's table-menu-items.ts (metro.config.js serves this file in its place on the web platform only, and it
// imports the phone's by its own name), with Stops and Keyboard shortcuts before Table settings (`stops-open`, `keys-open`; docs/design-system-table.md, Table menu). The rows
// open the Stops panel and the list of the table's keys, as the S and ? keys do (table-menu.canvaskit.tsx). The phone has neither, so its menu has no such rows.
import { menuItems as phoneMenuItems, type MenuItem, type MenuItemId, type MenuNav } from "./table-menu-items";

export type { MenuItem, MenuItemId, MenuNav } from "./table-menu-items";

/** The web's own row ids. The phone's MenuItemId does not name them, so the shared table never has to handle them; table-menu.canvaskit.tsx does. */
export const KEYS_ROW_ID = "keys";
export const STOPS_ROW_ID = "stops";
export type WebRowId = typeof KEYS_ROW_ID | typeof STOPS_ROW_ID;
type WebRow = Omit<MenuItem, "id"> & { id: WebRowId };

const STOPS_ROW: WebRow = { id: "stops", testID: "stops-open", label: "Stops", accessibilityLabel: "Stops", accessibilityHint: "Opens the panel where you choose the windows the table stops at", icon: null };
const KEYS_ROW: WebRow = { id: "keys", testID: "keys-open", label: "Keyboard shortcuts", accessibilityLabel: "Keyboard shortcuts", accessibilityHint: "Shows the list of the table's keys", icon: null };

/** The phone's rows with Stops and Keyboard shortcuts before Table settings, or before Copy game state, Resign and Leave the table when Table settings is left out. */
export function menuItems(nav: MenuNav, without?: readonly (MenuItemId | WebRowId)[], update?: string | null, setAside = 0): readonly (MenuItem | WebRow)[] {
  const phoneWithout = without?.filter((id): id is MenuItemId => id !== KEYS_ROW_ID && id !== STOPS_ROW_ID);
  const rows = phoneMenuItems(nav, phoneWithout, update, setAside);
  const added = [STOPS_ROW, KEYS_ROW].filter((row) => !without?.includes(row.id));
  const at = rows.findIndex((row) => row.id === "settings" || row.id === "debug" || row.id === "resign" || row.id === "leave");
  const index = at < 0 ? rows.length : at;
  return [...rows.slice(0, index), ...added, ...rows.slice(index)];
}
