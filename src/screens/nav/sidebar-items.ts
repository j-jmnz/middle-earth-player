// What the large window's sidebar holds and which of its items the screen in front belongs to (docs/design-system.md, Navigation).
// Pure, from the pathname, so a test reads it in Node; sidebar.tsx draws it.
import type { IconName } from "../../ui/icon-map";

export type SidebarKey = "campaigns" | "scenarios" | "online" | "decks" | "cards" | "collection" | "rules" | "news" | "history" | "feats" | "profile" | "settings";

export type SidebarItem = {
  key: SidebarKey;
  // The path the item goes to, and the root stack's name of its screen; a hub has no name, being a tab under every pushed screen.
  path: "/" | "/scenarios" | "/online/tables" | "/decks" | "/cards" | "/collection" | "/rules" | "/news" | "/history" | "/feats" | "/profile" | "/settings";
  screen?: "online/tables" | "collection" | "news" | "history" | "feats/index" | "profile" | "settings/index";
  testID: string;
  // A hub's printed icon, as its tab has, or one drawn for the sidebar. Settings has none: it draws the gear.
  icon?: IconName;
};

/** The groups under their headings, in order, then the foot, which has none. */
export const SIDEBAR_GROUPS: readonly { heading: "play" | "build" | "reference" | null; items: readonly SidebarItem[] }[] = [
  {
    heading: "play",
    items: [
      { key: "campaigns", path: "/", testID: "campaigns-tab", icon: "oneRing" },
      { key: "scenarios", path: "/scenarios", testID: "scenarios-tab", icon: "attack" },
      { key: "online", path: "/online/tables", screen: "online/tables", testID: "sidebar-online", icon: "players" },
    ],
  },
  {
    heading: "build",
    items: [
      { key: "decks", path: "/decks", testID: "decks-tab", icon: "hero" },
      { key: "cards", path: "/cards", testID: "cards-tab", icon: "unique" },
      { key: "collection", path: "/collection", screen: "collection", testID: "collection-open", icon: "box" },
    ],
  },
  { heading: "reference", items: [{ key: "rules", path: "/rules", testID: "rules-tab", icon: "lore" }] },
  {
    heading: null,
    items: [
      { key: "news", path: "/news", screen: "news", testID: "news-open", icon: "news" },
      { key: "history", path: "/history", screen: "history", testID: "history-open", icon: "clock" },
      { key: "feats", path: "/feats", screen: "feats/index", testID: "feats-open", icon: "trophy" },
      { key: "profile", path: "/profile", screen: "profile", testID: "sidebar-profile", icon: "person" },
      { key: "settings", path: "/settings", screen: "settings/index", testID: "settings-open" },
    ],
  },
];

// The routes that have the whole window: the three tables, and the fixture routes a script opens.
const WHOLE_WINDOW = [/^\/table\//, /^\/standalone\/table\//, /^\/online\/table\//, /^\/e2e\//];

/** Whether the screen in front has the sidebar beside it. */
export function showsSidebar(pathname: string): boolean {
  return !WHOLE_WINDOW.some((route) => route.test(pathname));
}

// Each screen under the item that owns it; the first that matches.
const OWNERS: readonly (readonly [RegExp, SidebarKey])[] = [
  [/^\/$/, "campaigns"],
  [/^\/(path|briefing|campaign|campaign-cards|log|resolution|xp|hero-swap|progression)(\/|$)/, "campaigns"],
  [/^\/(scenarios$|standalone\/)/, "scenarios"],
  [/^\/online(\/|$)/, "online"],
  [/^\/(decks$|deck\/|deck-import$|pool$)/, "decks"],
  [/^\/(cards$|card\/|card-group\/)/, "cards"],
  [/^\/collection$/, "collection"],
  [/^\/(rules$|rule\/|glossary$|booklet\/)/, "rules"],
  [/^\/news$/, "news"],
  [/^\/history$/, "history"],
  [/^\/feats(\/|$)/, "feats"],
  [/^\/profile$/, "profile"],
  [/^\/settings(\/|$)/, "settings"],
];

/**
 * The item the screen in front lights, or null for a screen no item owns. `progression`: the route carries a progression, whose screens
 * (its scenarios' briefings among them) belong to Campaigns, where a progression lives.
 */
export function sidebarCurrent(pathname: string, progression?: boolean): SidebarKey | null {
  if (progression && pathname.startsWith("/standalone/")) return "campaigns";
  return OWNERS.find(([route]) => route.test(pathname))?.[1] ?? null;
}

/**
 * Where in `routes` (the root stack's route names, bottom to top) a deck editor lies two or more screens down, or -1. A screen that
 * deep is hidden (React Activity, docs/architecture.md, Screens) and no longer holds its removal back, so the sidebar brings it to the
 * front first: its unsaved changes are then asked about, as on Back.
 */
export function hiddenEditor(routes: readonly string[]): number {
  const at = routes.lastIndexOf("deck/[id]");
  return at >= 0 && at < routes.length - 2 ? at : -1;
}
