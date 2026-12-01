// The rows of the table menu (docs/design-system-table.md, Table menu): the five things that left the top bar, the scenario's setup card, the list of keys and Resign. Pure, so a test
// reads the order and the words. The testIDs are the ones the controls had in the bar, so a test taps `table-menu`
// and then the same id.
import type { IconName } from "../../ui/icon-map.ts";
import { setAsideLabel, setAsideSaid } from "../words/list.ts";
import { OFFER_LINK_HINT, offerLinkLabel, offerTitle } from "../../ui/update/offer.ts";

/** What the menu needs of the table's navigation: the word the table's back control names the screen it leads to. */
export type MenuNav = { backLabel: string; backAccessibilityLabel: string };

export type MenuItemId = "update" | "leave" | "log" | "setAside" | "rules" | "booklet" | "setup" | "keys" | "settings" | "debug" | "resign";

export type MenuItem = {
  id: MenuItemId;
  // Leave the table goes rather than opens something, so its word is danger and it stands apart at the foot. The update offer is in the accent.
  tone?: "danger" | "accent";
  testID: string;
  label: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  // The printed icon the game has for the row: the One Ring before the update offer, none on the others.
  icon: IconName | null;
  // A mark drawn as views when no printed icon fits: Leave the table's door.
  glyph?: "leave";
};

/**
 * The menu's rows in order: what opens over the table (Log, Set aside with the number of cards its list holds, Rules, Booklet, the scenario's Setup card, Keyboard shortcuts, Table settings), Copy game state, Resign, then, apart at the foot, Leave the table
 * with its door mark and no more words (user request, 2026-10-27); a screen reader still hears where it goes and that the game is saved.
 * `without` leaves out the rows a game has nothing behind: Set aside while its list holds no card (`setAside` 0, src/play/store/set-aside.ts), Booklet for a cycle's scenario, the Setup card where there is none, Keyboard shortcuts on the phone, Copy game state while Debug tools is off. `update` is the version
 * on offer (src/ui/update/offer.ts): its row heads the menu, since the table shows no update ribbon (docs/design-system-table.md, Table menu).
 */
export function menuItems(nav: MenuNav, without?: readonly MenuItemId[], update?: string | null, setAside = 0): readonly MenuItem[] {
  const offer: MenuItem[] = update
    ? [
        {
          id: "update",
          testID: "update-open",
          label: offerTitle(update),
          accessibilityLabel: offerLinkLabel(update),
          accessibilityHint: `${OFFER_LINK_HINT}. The game is saved`,
          icon: "oneRing",
          tone: "accent",
        },
      ]
    : [];
  const rows: MenuItem[] = [
    ...offer,
    { id: "log", testID: "log-open", label: "Log", accessibilityLabel: "This round's log", icon: null },
    // The set-aside cards the players may read, and how many lie facedown (reading-panels.tsx, SetAsideList). The count is the list's, so a hidden card adds one and no name.
    { id: "setAside", testID: "set-aside-open", label: setAsideLabel(setAside), accessibilityLabel: setAsideSaid(setAside), accessibilityHint: "Lists the cards that are set aside", icon: null },
    { id: "rules", testID: "rules-open", label: "Rules", accessibilityLabel: "Look up a rule", icon: null },
    { id: "booklet", testID: "booklet-open", label: "Booklet", accessibilityLabel: "Open the booklet", icon: null },
    // The scenario's campaign card, its Setup side, shown large (user request, 2026-11-01).
    { id: "setup", testID: "setup-card-open", label: "Setup card", accessibilityLabel: "Show the scenario's setup card", icon: null },
    // The list of the table's keys on the web and the desktop, as the ? key opens it (src/play/chrome/web/shortcut-sheet.tsx). The phone has no keys, so the table leaves the row out there.
    { id: "keys", testID: "keys-open", label: "Keyboard shortcuts", accessibilityLabel: "Keyboard shortcuts", accessibilityHint: "Shows the list of the table's keys", icon: null },
    { id: "settings", testID: "settings-open", label: "Table settings", accessibilityLabel: "Table settings", accessibilityHint: "Opens the table settings", icon: null },
    // Debug tools (docs/design-system.md, Settings): the whole game as JSON on the clipboard, for a bug report. The table leaves the row out while the setting is off.
    { id: "debug", testID: "debug-copy", label: "Copy game state", accessibilityLabel: "Copy the game state", accessibilityHint: "Copies the whole game as text, hidden cards included", icon: null },
    // Gives the scenario up: the game is lost and its outcome opens (the table asks first). Danger, like Leave the table.
    { id: "resign", testID: "resign-open", label: "Resign", accessibilityLabel: "Resign the scenario", accessibilityHint: "Ends the scenario as lost, after you confirm", icon: null, tone: "danger" },
    {
      id: "leave",
      testID: "table-back",
      label: "Leave the table",
      accessibilityLabel: `Leave the table. ${nav.backAccessibilityLabel}`,
      accessibilityHint: "The game is saved",
      icon: null,
      glyph: "leave",
      tone: "danger",
    },
  ];
  const left = setAside > 0 ? rows : rows.filter((row) => row.id !== "setAside");
  return without ? left.filter((row) => !without.includes(row.id)) : left;
}
