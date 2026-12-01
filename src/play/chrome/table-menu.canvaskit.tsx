// The table menu on the web and the desktop: the phone's table-menu.tsx (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name). Its rows come from table-menu-items.canvaskit.ts, which adds Keyboard shortcuts; a tap on that row closes the menu and opens the list of
// the table's keys over the table, as the ? key does (src/play/chrome/web/shortcut-sheet.tsx; docs/design-system-table.md, Table menu). Every other row goes to the
// caller's onSelect.
import type { ComponentProps } from "react";

import { TableMenu as PhoneTableMenu } from "./table-menu";
import { KEYS_ROW_ID } from "./table-menu-items.canvaskit.ts";
import type { MenuItemId } from "./table-menu-items.ts";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";

export { MenuButton } from "./table-menu";

export function TableMenu({ onSelect, onClose, ...props }: ComponentProps<typeof PhoneTableMenu>) {
  // The phone's menu types its rows by the phone's ids; on the web the list holds one more (table-menu-items.canvaskit.ts).
  const select = (id: MenuItemId | typeof KEYS_ROW_ID) => {
    if (id !== KEYS_ROW_ID) {
      onSelect(id);
      return;
    }
    onClose();
    shortcutSheet.getState().set(true);
  };
  return <PhoneTableMenu {...props} onClose={onClose} onSelect={select} />;
}
