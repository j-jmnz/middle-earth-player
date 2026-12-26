// The page's own stylesheet on the web and the desktop (web build only, started by splash-glow.canvaskit.tsx): two rules the phone's controls get another way.
//   - The focus ring (docs/design-system-table.md, Screen reader) for every control that does not draw it itself. The phone's controls wear it through `useFocusRing`
//     (focus-ring.canvaskit.ts); a Pressable that does not (the rail's items, History, the table's phase rail, the booklet's page region) showed the browser's own 1 px
//     outline. The design ring is 2 pt wide, 2 pt off, in accentHigh, for a keyboard's focus only (`:focus-visible`). A control that wears the ring itself puts the
//     browser's outline out inline while it shows, which wins over this rule, so a focused control wears one ring.
//   - A gamepad's focus, which the browser does not call visible, and the line under a text field a gamepad entered on a handheld PC (docs/design-system-table.md, Gamepad).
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
//   - The command column's fade into the wide window's side margin (Wide window in docs/design-system-table.md): the fade the column stands on (table/view.tsx) ends on the block's right edge, and a margin
//     of fog beside it would show that edge as a straight line top to bottom. A pseudo-element of the fade carries the same fade, with the same stops, on into the margin, itself fading out to nothing.
// One stylesheet, written once. Every size in it is in rem, which the root layout keeps at 14 pt times the UI scale (and the table's fit frame at the fitted scale while the table is shown), so the sizes follow the scale in force
// and no rule is rewritten when it changes.
import { RING_OFFSET, RING_WIDTH } from "../focus-ring-style.ts";
import { REM_BASE, TOUCH_FLOOR } from "../ui-scale.ts";
import { FIELD_HINT_ID } from "./gamepad/field-hint.ts";
import { FIELD_ATTRIBUTE } from "./gamepad/controls.ts";
import { PAD_ATTRIBUTE } from "./gamepad/pad-store.ts";
import { startTouchGuards, TABLE } from "./touch-guards.ts";

const STYLE_ID = "page-styles";

// What takes a keyboard's focus: a control, a link and anything with a tab stop (a scroller that holds the keys). The table's own root takes keys, not a ring.
const FOCUSED = ':is([role="button"], [role="tab"], [role="link"], a, button, [tabindex]:not([tabindex="-1"])):not([data-testid="table"]):focus-visible';

// A hub's screen behind the one in front: the tab navigator writes `z-index: -1` inline on the hidden hub's box and `inert` on the screen inside it.
export const HIDDEN_HUB = '[style*="z-index: -1"] > [inert]';

// A stack screen under the one in front: the stack navigator writes `display: none` inline on it, and `inert`.
export const UNDER_SCREEN = '[inert][style*="display: none"]';

// What a gamepad is on (gamepad/controls.ts): the browser does not count a pad as a keyboard, so the ring is drawn on `:focus` while the pad is in use. It lies inside the control, since a list clips what stands
// outside its rows, and on a pseudo-element, since a tile's face covers an outline drawn inside it. A control that wears its own ring has put its outline out inline (focus-ring.canvaskit.ts) and gets no second one.
const PAD_FOCUS = `html[${PAD_ATTRIBUTE}] ${FOCUSED.replace(":focus-visible", ":focus")}:not([data-testid$="-scrim"], [data-testid="dock-more"])`;

// The dock's "i" pill is 26 pt at Medium (table-dock.tsx, PILL).
const PILL = 26;

// A size drawn at Medium, in pt, as the rem that is that many points at the scale in force.
const rem = (value: number): string => `${Math.round((value / REM_BASE) * 1e5) / 1e5}rem`;

// The custom property the fit frame sets on the page while the table shows a side margin (table/web/fit-frame.tsx).
export const SIDE_VAR = "--fit-side";

// The column's fade (table/view.tsx): its inline style names this gradient, and nothing else on the table uses it.
const COLUMN_FADE = '[style*="radial-gradient(100% 100% at 100% 100%"]';

// What the web app and the desktop add. `manipulation` leaves pan and pinch to the app and takes away the double-tap zoom. On the table, `pan-x pan-y` also takes away the pinch zoom of the page (a gesture of
// the table itself, set by its own handlers, is not touched: the effective touch-action is the one every ancestor allows). `overscroll-behavior: none` stops the page bouncing behind the canvas;
// a scroller inside a screen still scrolls, and bounces where the system makes it.
export const TOUCH_CSS: readonly string[] = [
  "html, body { overscroll-behavior: none; }",
  "html { touch-action: manipulation; }",
  `${TABLE} { touch-action: pan-x pan-y; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }`,
];

// The fade's vertical profile at the column's right edge: the radial gradient's own stops along its bottom-right corner's edge (table/view.tsx).
const EDGE_FADE_STOPS = "rgb(var(--night)) 0%, rgb(var(--night) / 0.92) 35%, rgb(var(--night) / 0) 100%";
const MARGIN_FADE = "linear-gradient(to right, #000 0%, rgba(0, 0, 0, 0.55) 40%, transparent 100%)";

/** The stylesheet's text; with `touch`, the touch rules too. */
export function pageCss(touch = false): string {
  // The hit slop that lifts the 26 pt pill to a 44 pt target (`touchSlop`): half of what the target has over the pill, none when the pill is already as tall.
  const tall = `max(0px, calc((max(${TOUCH_FLOOR}px, ${rem(TOUCH_FLOOR)}) - ${rem(PILL)}) / 2))`;
  return [
    `${FOCUSED} { outline: ${rem(RING_WIDTH)} solid rgb(var(--accentHigh)); outline-offset: ${rem(RING_OFFSET)}; }`,
    `${PAD_FOCUS} { outline-style: none; }`,
    `${PAD_FOCUS}:not([style*="outline-style: none"])::after { content: ""; position: absolute; inset: 0; z-index: 1; border-radius: inherit; border: ${rem(RING_WIDTH)} solid rgb(var(--accentHigh)); pointer-events: none; }`,
    // A switch row has no room at its sides, so its ring stands a little outside its words and its switch.
    `html[${PAD_ATTRIBUTE}] [role="switch"]:focus::after { left: -${rem(8)} !important; right: -${rem(8)} !important; border-radius: ${rem(12)} !important; }`,
    // A popover's list clips the ring its rows draw outside themselves.
    `html[${PAD_ATTRIBUTE}] :is([data-testid$="-popover-scroll"], [data-testid$="-menu-scroll"]) :focus > * { outline-offset: -${rem(RING_WIDTH)} !important; }`,
    // A text field the pad has marked and not entered: an input has no pseudo-element. A field inside a capsule wears the ring on the capsule, as it does once entered.
    `html[${PAD_ATTRIBUTE}] [${FIELD_ATTRIBUTE}], html[${PAD_ATTRIBUTE}] .rounded-control:has(> [${FIELD_ATTRIBUTE}]) { outline: ${rem(RING_WIDTH)} solid rgb(var(--accentHigh)); outline-offset: -${rem(RING_WIDTH)}; }`,
    `html[${PAD_ATTRIBUTE}] .rounded-control > [${FIELD_ATTRIBUTE}] { outline-style: none; }`,
    `#${FIELD_HINT_ID} { position: fixed; z-index: 2147483647; pointer-events: none; padding: ${rem(4)} ${rem(10)}; border-radius: ${rem(12)}; border: 1px solid rgb(var(--bone) / 0.3); background: rgb(var(--raised)); color: rgb(var(--bone)); font-family: system-ui, sans-serif; font-size: ${rem(13)}; line-height: ${rem(18)}; }`,
    `[role="button"][data-testid^="section-"]:focus-visible { position: relative; z-index: 1; border-radius: ${rem(12)}; }`,
    `:has(> [data-testid="booklet-close"]) { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + ${rem(RING_WIDTH + RING_OFFSET)}); }`,
    `${HIDDEN_HUB} { visibility: hidden; }`,
    `${UNDER_SCREEN} { display: flex !important; visibility: hidden; }`,
    `[data-testid="dock-more"] { position: relative; }`,
    `[data-testid="dock-more"]::after { content: ""; position: absolute; top: calc(-1 * ${tall}); bottom: calc(-1 * ${tall}); left: -${rem(6)}; right: -${rem(12)}; }`,
    `${COLUMN_FADE}::after { content: ""; position: absolute; top: 0; bottom: 0; left: 100%; width: var(${SIDE_VAR}, 0px); background-image: linear-gradient(to top, ${EDGE_FADE_STOPS}); -webkit-mask-image: ${MARGIN_FADE}; mask-image: ${MARGIN_FADE}; pointer-events: none; }`,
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
 * the theme in force), so a theme change needs nothing; the sizes are in rem and follow the UI scale in force.
 */
export function startPageStyles(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  // The plain web build (`pnpm web`, a developer's) keeps the browser's own touch behaviour.
  const touch = process.env.EXPO_PUBLIC_WEBAPP === "1" || process.env.EXPO_PUBLIC_DESKTOP === "1";
  if (touch) startTouchGuards(document);
  writeStyle(pageCss(touch));
}
