// The page's own stylesheet on the web and the desktop (web build only, started by splash-glow.canvaskit.tsx): two rules the phone's controls get another way.
//   - The focus ring (docs/design-system-table.md, Screen reader) for every control that does not draw it itself. The phone's controls wear it through `useFocusRing`
//     (focus-ring.canvaskit.ts); a Pressable that does not (the rail's items, History, the table's phase rail, the booklet's page region) showed the browser's own 1 px
//     outline. The design ring is 2 pt wide, 2 pt off, in accentHigh, for a keyboard's focus only (`:focus-visible`). A control that wears the ring itself puts the
//     browser's outline out inline while it shows, which wins over this rule, so a focused control wears one ring.
//   - The dock's "i" (`dock-more`) hit area. The phone pads the 26 pt pill to a 44 pt target with `hitSlop`, which react-native-web ignores, so a pseudo-element reaches
//     the same slop (top and bottom to 44 pt, 6 pt left, 12 pt right: table-dock.tsx) without moving the pill or the line's words.
//   - The fold headers (`section-<id>`, kit/fold-section.tsx): their Pressable is a plain box around a rounded face, so the ring follows the face's 12 pt radius, and it
//     stands above the section's body, which would otherwise paint over the ring's lower edge.
//   - The booklet's Close button sits on the window's bottom edge (routes/booklet/[id].tsx, which has no web variant): its bar keeps the ring's room below it.
//   - A hub that is not in front is not painted. The tabs keep every hub mounted and laid out behind the one in front (routes/(tabs)/_layout.tsx: no React Activity
//     there), and the navigator only puts it under (`z-index: -1` on its box, `inert` on its screen). A browser still paints it: four hidden hubs, each with a
//     backdrop of fog layers wider than the window, were about 50 layers of over a megapixel that the page held for nothing, and a desktop Chromium left elements of
//     the hub in front unpainted, though they still took clicks (user report, 2026-11-29). `visibility: hidden` keeps the hub's layout and its state and paints nothing.
//   - The touch rules (TOUCH_CSS, the web app and the desktop builds; a touchscreen PC such as a handheld runs the desktop app): no double-tap zoom anywhere, no pinch zoom of the page and no long-press callout or text selection on the table, and no rubber-band
//     scroll of the page behind the canvas. A screen keeps its own scroll and its own pinch (the card's picture zooms by pinch); only the page itself and the table are held still.
// One stylesheet, written once and rewritten when the UI scale changes.
import { RING_OFFSET, RING_WIDTH, ringRoom } from "../focus-ring-style.ts";
import { tableSettings, type UiScaleOption } from "../table-settings.ts";
import { touchSlop, uiFactor } from "../ui-scale.ts";
import { startTouchGuards, TABLE } from "./touch-guards.ts";

const STYLE_ID = "page-styles";

// What takes a keyboard's focus: a control, a link and anything with a tab stop (a scroller that holds the keys). The table's own root takes keys, not a ring.
const FOCUSED = ':is([role="button"], [role="tab"], [role="link"], a, button, [tabindex]:not([tabindex="-1"])):not([data-testid="table"]):focus-visible';

// A hub's screen behind the one in front: the tab navigator writes `z-index: -1` inline on the hidden hub's box and `inert` on the screen inside it.
export const HIDDEN_HUB = '[style*="z-index: -1"] > [inert]';

// The dock's "i" pill is 26 pt at Medium (table-dock.tsx, PILL).
const PILL = 26;

const px = (value: number): string => `${Math.round(value * 100) / 100}px`;

// What the web app and the desktop add. `manipulation` leaves pan and pinch to the app and takes away the double-tap zoom. On the table, `pan-x pan-y` also takes away the pinch zoom of the page (a gesture of
// the table itself, set by its own handlers, is not touched: the effective touch-action is the one every ancestor allows). `overscroll-behavior: none` stops the page bouncing behind the canvas;
// a scroller inside a screen still scrolls, and bounces where the system makes it.
export const TOUCH_CSS: readonly string[] = [
  "html, body { overscroll-behavior: none; }",
  "html { touch-action: manipulation; }",
  `${TABLE} { touch-action: pan-x pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }`,
];

/** The stylesheet's text for a UI scale; with `touch`, the touch rules too. */
export function pageCss(scale: number, touch = false): string {
  const tall = px(touchSlop(scale, PILL * scale));
  return [
    `${FOCUSED} { outline: ${px(RING_WIDTH * scale)} solid rgb(var(--accentHigh)); outline-offset: ${px(RING_OFFSET * scale)}; }`,
    `[role="button"][data-testid^="section-"]:focus-visible { position: relative; z-index: 1; border-radius: ${px(12 * scale)}; }`,
    `:has(> [data-testid="booklet-close"]) { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + ${px(ringRoom(scale))}); }`,
    `${HIDDEN_HUB} { visibility: hidden; }`,
    `[data-testid="dock-more"] { position: relative; }`,
    `[data-testid="dock-more"]::after { content: ""; position: absolute; top: -${tall}; bottom: -${tall}; left: -${px(6 * scale)}; right: -${px(12 * scale)}; }`,
    ...(touch ? TOUCH_CSS : []),
  ].join("\n");
}

function writeStyle(css: string): void {
  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== css) style.textContent = css;
}

let started = false;

/**
 * Starts the stylesheet: once for the life of the page, like CanvasKit's load. The ring's colour is the theme's own variable (`--accentHigh`, which the root layout sets for
 * the theme in force), so a theme change needs nothing; the sizes follow the UI scale setting, read from the settings store.
 */
export function startPageStyles(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  // The plain web build (`pnpm web`, a developer's) keeps the browser's own touch behaviour.
  const touch = process.env.EXPO_PUBLIC_WEBAPP === "1" || process.env.EXPO_PUBLIC_DESKTOP === "1";
  const write = (option: UiScaleOption) => writeStyle(pageCss(uiFactor(option), touch));
  if (touch) startTouchGuards(document);
  write(tableSettings.getState().settings.uiScale);
  tableSettings.subscribe((state, previous) => {
    if (state.settings.uiScale !== previous.settings.uiScale) write(state.settings.uiScale);
  });
}
