// Size classes, not devices (docs/design-system.md, Standard 8 and Tablets). Material 3's
// window size classes on the window's width in logical points (its points over the UI scale), so Split View, Stage Manager and a
// foldable lay out by the room they have, and the same code serves a phone and a tablet. Pure, so a test reads it in Node; the hooks
// that feed it are use-size-class.ts.
import type { ViewStyle } from "react-native";

export type SizeClass = "compact" | "medium" | "expanded";

/** A tablet: a screen whose shorter side is at least this many points. On Auto only a tablet turns (screen-orientation.ts). */
export const TABLET_MIN_SIDE = 600;
/** The width at which compact becomes medium, in logical points. */
export const MEDIUM_MIN = 600;
/** The width at which medium becomes expanded: the navigation rail, and the two-pane screens. */
export const EXPANDED_MIN = 840;
/** The width from which an expanded window is large: the sidebar, not the rail (not in a short window). */
export const LARGE_MIN = 1200;
/** A reading column: about 50 to 75 characters of body text. */
export const READABLE = 640;
/** A list or grid column that is not prose. */
export const WIDE = 1040;
/** The navigation rail's width, before the left safe inset. */
export const RAIL = 88;
/** The large window's sidebar width, before the left safe inset. */
export const SIDEBAR = 200;
/** The inset on each side of a page: the one left edge every hub and pushed screen starts at. */
export const PAGE_INSET = 24;
/** The group of buttons in a pinned action bar on a wide screen. */
export const ACTION_GROUP = 420;
/** The action bar's button group in a medium window: centred, and narrower than the 640 reading column. */
export const MEDIUM_ACTION_GROUP = 480;
/** The widest a search field gets in a row of controls outside compact. */
export const SEARCH_WIDTH = 360;

/** The style that keeps a text field from stretching across a tablet's or a window's page; undefined on a phone. `width` in points at Medium. */
export function fieldCap(size: SizeClass, s: number, width?: number): { maxWidth: number } | undefined {
  return size === "compact" ? undefined : { maxWidth: (width ?? SEARCH_WIDTH) * s };
}
/** The narrowest a button sized to its words gets outside compact: wider than a short word, well under ACTION_GROUP. */
export const BUTTON_MIN = 180;
/** The widest a floating paper sheet gets outside compact. */
export const SHEET_MAX = 560;
/** Under this height a window is short: a phone on its side. */
export const SHORT_WINDOW = 480;
/** Under this height, in screen points, a phone on its side is a small one: its table has its own layout. */
export const SMALL_TABLE = 380;
/** Under this height a compact window is a small phone's: 700 screen points at Small, where a phone starts. */
export const SMALL_PHONE = 800;

/**
 * The width (or height) a layout event leaves a measured view with. A screen under the one on top is hidden (React Activity,
 * docs/architecture.md, Screens) and its views then report 0: the last measured width stays, so the view keeps its children, and
 * with them the state the player set (a pool's filters, a list's place).
 */
export function measuredWidth(current: number, next: number): number {
  return next > 0 ? next : current;
}

/** The gap between two panes, in logical points. */
export const PANE_GAP = 24;

/** Where a control stands: in a column on a page (start edge), in a paper sheet (centred), or in a parent that sets its width. */
export type ControlSlot = "page" | "sheet" | "parent";

/** Whether a button or a track takes the width its parent gives it: always in compact, else where the parent sets it or it asks to. */
export function fillsWidth(size: SizeClass, slot: ControlSlot, fill = false): boolean {
  return fill || size === "compact" || slot === "parent";
}

/**
 * Where an action bar's buttons stand outside compact: in the page's reading column (the default), at the start of a pane or of a page
 * whose content has no column ("fill"), or centred under a floating sheet ("sheet").
 */
export type BarAlign = "fill" | "sheet";

export type BarFrame = { column: ViewStyle; group: ViewStyle; slot: ControlSlot };

/**
 * An action bar's frame outside compact, or null in compact, where its buttons fill the width. `column` is where the bar's group stands
 * (the reading column, start-aligned beside a rail or sidebar and centred in medium, as the page's), and `group` is as wide as what it
 * holds, capped at ACTION_GROUP (MEDIUM_ACTION_GROUP in medium).
 */
export function barFrame(size: SizeClass, rail: boolean, align: BarAlign | undefined, scale = 1): BarFrame | null {
  if (size === "compact") return null;
  const sheet = align === "sheet";
  const cap = (size === "medium" ? MEDIUM_ACTION_GROUP : ACTION_GROUP) * scale;
  return {
    column: align == null ? { width: "100%", maxWidth: READABLE * scale, alignSelf: rail ? "flex-start" : "center" } : {},
    group: { alignSelf: sheet ? "center" : "flex-start", maxWidth: cap },
    slot: sheet ? "sheet" : "page",
  };
}

/** Whether the screen (not the window) is a tablet: the shorter of its sides is at least 600 points. */
export function isTabletScreen(width: number, height: number): boolean {
  return Math.min(width, height) >= TABLET_MIN_SIDE;
}

/** The smallest window whose table holds both players' halves (docs/design-system-table.md, Both players), in logical points: two halves with cards of about 60 pt. */
const HALVES_MIN = { width: 1000, height: 640 };

/** Whether a window holds both players' halves of the table at a UI scale. */
export function holdsHalves(windowWidth: number, windowHeight: number, scale: number): boolean {
  return windowWidth >= HALVES_MIN.width * scale && windowHeight >= HALVES_MIN.height * scale;
}

/** Whether a screen, however it is held, can have a window that holds both halves: no phone's can. Settings offers Show both players only there. */
export function isHalvesScreen(width: number, height: number): boolean {
  return holdsHalves(Math.max(width, height), Math.min(width, height), 1);
}

/** The window's size class, from its width in screen points and the UI scale. */
export function sizeClass(windowWidth: number, scale = 1): SizeClass {
  const logical = windowWidth / scale;
  if (logical >= EXPANDED_MIN) return "expanded";
  if (logical >= MEDIUM_MIN) return "medium";
  return "compact";
}

/** A window too short for the tall layouts (a phone in landscape), by its height in screen points. */
export function isShortWindow(windowHeight: number, scale = 1): boolean {
  return windowHeight / scale < SHORT_WINDOW;
}

/**
 * A small phone upright, or a compact window as low as one (docs/design-system.md, Small phones): a list's head is one line and its
 * filters are in the Filter sheet, so the first item starts high. By the room, so a taller phone at a large UI scale is one too.
 */
export function isSmallPhone(windowWidth: number, windowHeight: number, scale = 1): boolean {
  return sizeClass(windowWidth, scale) === "compact" && !isShortWindow(windowHeight, scale) && windowHeight / scale < SMALL_PHONE;
}

/** A small phone on its side, or a window as low as one (docs/design-system-table.md, Small phones). By the screen's points: the table's card, not its words, sets the rows. */
export function isSmallTable(windowHeight: number): boolean {
  return windowHeight < SMALL_TABLE;
}

/**
 * The window's height without the on-screen keyboard. A browser's keyboard shortens the visible height (`visible`, which useWindowDimensions gives on
 * the web) and not the page's (`page`, 0 off the web), so a taller phone stays one while the player types.
 */
export function heightUnderKeyboard(visible: number, page: number): number {
  return Math.max(visible, page);
}

/** Whether the window has the full rail at the left, with News and Settings at its foot, in an expanded window. */
export function showsRail(size: SizeClass): boolean {
  return size === "expanded";
}

/**
 * Whether the tabs stand at the left at all: in the rail, or in a short window that is not compact (a phone on its side) in the compact rail, since a
 * dock would take a fifth of its height. The pages lay out by `showsRail`: beside a medium window's compact rail they stay centred, with the menu in their head.
 */
export function tabsAtSide(size: SizeClass, short: boolean): boolean {
  return showsRail(size) || (short && size !== "compact");
}

/** Whether the window is large: 1200 logical points wide or more and not short. */
export function isLargeWindow(windowWidth: number, windowHeight: number, scale = 1): boolean {
  return windowWidth / scale >= LARGE_MIN && !isShortWindow(windowHeight, scale);
}

/** The room the screens have beside the sidebar: the window's width, less the sidebar in a large window. */
export function roomWidth(windowWidth: number, large: boolean, scale = 1): number {
  return large ? windowWidth - SIDEBAR * scale : windowWidth;
}

/**
 * The padding on each side of a column that leaves `inset` to spare on each side when centred. Beside a rail or sidebar (`start`) the
 * column starts at the page inset and all the spare room is after it; the column is as wide either way.
 */
export function sidePads(inset: number, start: boolean): { left: number; right: number } {
  return start ? { left: 0, right: 2 * inset } : { left: inset, right: inset };
}

/**
 * The padding of the rows of a list that is not inset (each row pads itself): beside a rail or sidebar (`start`) from the page inset
 * (`edge`), in a centred column by the spare room but never less than the inset, and none where the column is the screen.
 */
export function rowPads(inset: number, start: boolean, edge: number): { paddingLeft: number; paddingRight: number } | { paddingHorizontal: number } | undefined {
  if (start) return { paddingLeft: edge, paddingRight: Math.max(2 * inset - edge, edge) };
  return inset > 0 ? { paddingHorizontal: Math.max(inset, edge) } : undefined;
}

/** The widest a hub's content gets beside a rail or sidebar, in logical points: six catalogue tiles across. */
export const HUB_WIDE = 1680;

/** How wide a column may get: a reading column (640), a wide one (1040), or a screen's own cap in logical points (the Feats grid's 860). */
export type ColumnCap = "readable" | "wide" | number;

/** A column's widest width in screen points, or null in compact, where the column is the screen. */
export function capWidth(size: SizeClass, max: ColumnCap, scale = 1): number | null {
  if (size === "compact") return null;
  const points = max === "readable" ? READABLE : max === "wide" ? WIDE : max;
  return points * scale;
}

/** The inset on each side of a list `width` wide that centres a capped column; 0 in compact or when the list is already narrower. */
export function gutter(width: number, size: SizeClass, max: ColumnCap, scale = 1): number {
  const cap = capWidth(size, max, scale);
  if (cap == null) return 0;
  return Math.max(0, Math.floor((width - cap) / 2));
}

export type PaneKind = "list-detail" | "supporting";

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * The two panes of an expanded screen, in screen points, for `width` of room. `side` is the fixed pane (the list of a list-detail,
 * or the supporting pane): a share of the width held between the kind's range (list-detail 320 to 400, supporting 320 to 480, at
 * Medium) or `range` when a screen needs another (the deck editor's 360 to 440). `main` is the rest after the 24 point gap.
 * `side` is floored first, so the two panes and the gap never add up to more than `width`.
 */
export function paneWidths(kind: PaneKind, width: number, scale = 1, range?: { min: number; max: number }): { side: number; main: number; gap: number } {
  const gap = PANE_GAP * scale;
  const [share, low, high] = kind === "list-detail" ? [0.34, 320, 400] : [0.36, 320, 480];
  const min = (range?.min ?? low) * scale;
  const max = (range?.max ?? high) * scale;
  const side = Math.floor(Math.min(clamp(width * share, min, max), Math.max(0, width - gap)));
  return { side, main: Math.floor(Math.max(0, width - side - gap)), gap };
}

/**
 * How many columns of about `target` logical points (and `gap` between them) fit in `width` screen points, never fewer than `min`.
 * The gap and target are Medium's numbers; the width is divided by the scale.
 */
export function columnsFor(width: number, target: number, gap: number, scale = 1, min = 1): number {
  const logical = width / scale;
  return Math.max(min, Math.floor((logical + gap) / (target + gap)));
}

/** The narrowest a setting's words get beside their control, in logical points. */
export const SETTING_WORDS_MIN = 220;

export type SettingLine = { box: ViewStyle; words: ViewStyle; control: ViewStyle };

/**
 * A Settings page row outside compact: the words at the start, the control unstretched at the end, the control wrapping under them in a
 * narrower pane. `controlWidth` (logical points) is for a control with no width of its own (the volume track).
 */
export function settingLineStyles(s: number, controlWidth?: number): SettingLine {
  return {
    box: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 * s, rowGap: 8 * s },
    words: { flexGrow: 1, flexShrink: 1, flexBasis: SETTING_WORDS_MIN * s },
    control: { maxWidth: "100%", ...(controlWidth == null ? {} : { width: controlWidth * s }) },
  };
}
