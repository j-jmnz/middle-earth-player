// The top bar's three zones (docs/design-system-table.md): the dials at the left, the phase rail centered on the screen (user request,
// 2026-10-29; it sat between the dials and the menu before, right of the middle), one menu button at the right. The rail never truncates
// its words: its floor is the widest it can be, counted from its own words (the widest phase) at their type size and its seven ticks.
// Pure, so a test reads it.
import { ROUND_PHASES, STEP_WORDS } from "../phases/rail.ts";
import { CHIP, COLS } from "../dream-chaser/island-table.ts";
import { touch, UI_SCALES } from "../../ui/ui-scale.ts";

// The bar's height: the 46 pt threat dial with 3 pt above and below; its pop (1.22) and the peek's bone ring may reach past the bar
// over the canvas's own top gutter. The rail's two lines (phase, ticks) fit in it.
export const TOP_BAR = 52;
// The room above the bar when the screen gives none (no screen shows the status bar, so the top inset is 0 in landscape): the dial
// stands 3 pt under the bar's top edge and its pop (1.22) reaches 5 pt above the dial, off the screen and into a phone's rounded
// corner (user report, 2026-10-29).
export const BAR_TOP = 8;

/** Where the bar's top edge is: under the top inset, and never at the screen's very edge (BAR_TOP at the UI scale `s`). */
export function barTopOf(insetTop: number, s: number): number {
  return Math.max(insetTop, BAR_TOP * s);
}
export const MENU_BUTTON = 44;
/** The Chat pill of an online table beside the menu button (screens/online/chat): its width and the gap to the menu button, in points at Medium. `trail` of `barZones` is `chatTrail(scale)` while the pill shows. */
export const CHAT_PILL = 60;
export const chatTrail = (scale: number): number => (CHAT_PILL + 8) * scale;
// The bar's side padding (px-2 in table/top-bar.tsx).
export const BAR_PAD = 8;
const GAP = 8;
// Wide enough for the widest pill with both neighbor phases inline (RAIL_WIDE), with room over.
export const RAIL_MAX = 460;

// The rail is two lines (phase-rail.tsx): the phase, and the round's seven phases as ticks under it. Its floor comes from those words
// and marks, never from a guess about the bar:
// - the phase is Marcellus SC at 17 pt tracked 4 pt, its lower case drawn as small capitals. A letter of the phase words averages
//   up to 0.61 em ("Combat"; "Encounter" 0.54); 0.62 leaves a margin, plus the tracking;
// - Setup and the mulligan have no phase, so their step takes the phase's place, in the same type;
// - the ticks are seven 22 pt bars 5 pt apart;
// - the neighbor phases' names are label size (11 pt) in Barlow Semi Condensed, which averages under 0.48 em a letter; 0.55 leaves
//   a margin;
// - none counts shrinking (PhaseRail may shrink the phase to 85%), which is more margin, nor the glow;
// - the rail adds 4 pt each side, and the phase line keeps the room of the accent S that marks a stop ahead (STOP_MARK, counted
//   whether or not it shows) on both sides of the phase, so the phase stays on the rail's middle (user request, 2026-10-29).
const PHASE_SIZE = 17;
const PHASE_EM = 0.62;
const PHASE_TRACK = 4;
const LABEL_SIZE = 11;
const LABEL_EM = 0.55;
const RAIL_CHROME = 8;
/** The round's seven phases as ticks under the phase: each tick's width and the gap between two. */
export const TICK = 22;
export const TICK_GAP = 5;
const TICKS = 7 * TICK + 6 * TICK_GAP;
// The accent S that marks a stop ahead at the end of the phase's line.
export const STOP_MARK = 14;
/** The gap on each side of the phase between it and a neighbor phase's name, inline on the phase's line (rail wide). */
export const NEIGHBOR_GAP = 8;
// The widest neighbor phase's name at label size.
const PHASE_SLOT = Math.max(...ROUND_PHASES.map((name) => Math.ceil(name.length * LABEL_EM * LABEL_SIZE)));
// The headlines the rail shows: the seven phases, "Beginning" and "End" (rail.ts), and the two steps that have no phase.
const HEADLINES = [...ROUND_PHASES, "Beginning", "End", STEP_WORDS.afterOpening, STEP_WORDS.mulligan];

const phaseLine = (word: string) => Math.ceil(word.length * (PHASE_EM * PHASE_SIZE + PHASE_TRACK)) + 2 * STOP_MARK;

/** The width the rail needs to show a headline (a phase, or a step with no phase) whole over the ticks, plus its chrome. */
export function headlineWidth(word: string): number {
  return Math.max(phaseLine(word), TICKS) + RAIL_CHROME;
}

/** The rail's floor: the widest it can be, by its own words and ticks (the widest headline, the seven ticks). */
export const RAIL_FLOOR = Math.max(...HEADLINES.map(headlineWidth));

// The rail shows the neighbor phases, inline on the phase's line, when it can hold the widest phase with both of them.
export const RAIL_WIDE = Math.max(RAIL_FLOOR, Math.max(...HEADLINES.map(phaseLine)) + 2 * (PHASE_SLOT + NEIGHBOR_GAP) + RAIL_CHROME);

export type BarZones = {
  left: number;
  rail: number;
  right: number;
  // The dials are wider than the left zone: the left zone scrolls sideways, and no dial is cut.
  scroll: boolean;
};

/**
 * `bar` is the bar's width inside the side insets; `dials` the natural width of the dials (0 until measured); `center` where the
 * screen's middle falls on the bar, from its left edge (the bar's own middle when not given). The rail stands on the screen's middle
 * (user request, 2026-10-29, asked three times): as wide as it can be clear of the dials and the menu button, never under its floor.
 * When the dials need more room than that leaves them (two seats with Life and the Burden deck on a phone), the left zone scrolls
 * rather than the rail moving off the middle. Only when the menu side cannot hold half the floor does the rail leave the middle: the
 * room between the dials and the menu button is shared on both sides of it, and when even that is too little, the rail wins and the
 * left zone scrolls. At a UI `scale` the widths come in and go out in screen points, and the arithmetic is the Medium one in
 * logical points.
 */
export function barZones(bar: number, dials: number, scale = 1, center = bar / 2, trail = 0): BarZones {
  // The bar is worked out in logical points (the sizes above, at Medium) and drawn at `scale`; the menu button keeps its 44 pt floor.
  const menu = touch(scale, MENU_BUTTON) / scale + trail / scale;
  const room = bar / scale;
  const natural = dials / scale;
  const need = Math.ceil(natural) + GAP;
  const right = menu + GAP;
  const middle = center / scale;
  const menuHalf = room - right - middle;
  if (Math.min(menuHalf, middle) >= RAIL_FLOOR / 2) {
    const half = Math.min(RAIL_MAX / 2, menuHalf, Math.max(middle - need, RAIL_FLOOR / 2));
    const left = middle - half;
    return { left: left * scale, rail: 2 * half * scale, right: (room - left - 2 * half) * scale, scroll: need > left };
  }
  const free = room - natural - GAP - right;
  if (free >= RAIL_FLOOR) {
    const rail = Math.min(RAIL_MAX, free);
    const side = (free - rail) / 2;
    return { left: (natural + GAP + side) * scale, rail: rail * scale, right: (right + side) * scale, scroll: false };
  }
  const left = Math.max(0, Math.min(need, room - RAIL_FLOOR - right));
  return { left: left * scale, rail: Math.max(0, room - left - right) * scale, right: right * scale, scroll: Math.ceil(natural) > left };
}

/**
 * The zones when the scenario dials may move their names under the rings (Top bar, The threat dial). `labelled` is the dials row's width measured with the names beside the rings (0 when there is none to move), `dials` its width now, in screen points.
 * The dials caption their names when the row with them beside the rings would scroll the left zone. A caption takes no room in the row, so the row then holds the rings alone. The zones are those of the row with its names beside the rings, so the rail never
 * changes size, and the row scrolls only if it is still too wide with the rings alone. The answer reads `labelled`, never the current width, so it cannot flip back and forth.
 */
export function dialZones(bar: number, dials: number, labelled: number, scale = 1, center = bar / 2, trail = 0): BarZones & { captioned: boolean } {
  const held = barZones(bar, labelled, scale, center, trail);
  if (labelled <= 0 || !held.scroll) return { ...barZones(bar, dials, scale, center, trail), captioned: false };
  return { ...held, scroll: Math.ceil(dials / scale) + GAP > held.left / scale, captioned: true };
}

/** The row's width with its names beside the rings, kept while they stand there. Within one makeup (`key`) the widest width is kept, never a narrower one: a layout event of the captioned row can reach the handler before the render that made it wordless. A new key takes the new width. */
export function keepWidest(was: { key: string; width: number }, key: string, width: number): { key: string; width: number } {
  return was.key === key && was.width >= width ? was : { key, width };
}

// ---- The dials row: the Heading dial (phase 39b, docs/design-system-table.md, Top bar). All sizes are logical points at Medium, as the zones above. ----

/** A dial's disc, the padding either side of a dial, the gap between a disc and its label, and the gap between two dials (table-chrome.tsx, table/top-bar.tsx). */
export const DIAL_SIZE = 46;
export const DIAL_PAD = 4;
export const DIAL_LABEL_GAP = 6;
export const DIAL_GAP = 10;
/**
 * How far below a dial's row (the 46 pt disc, at least a 44 pt target) a change badge's foot sits so it ends inside the bar's foot, not past it:
 * the bar's room under the row, less 1 pt. The badge hangs from the row's bottom edge by this much (`bottom: -badgeFoot(s)`), over the disc's foot.
 */
export function badgeFoot(scale: number): number {
  const row = Math.max(touch(scale, 44), DIAL_SIZE * scale);
  return Math.max(0, (TOP_BAR * scale - row) / 2 - scale);
}
/**
 * The scale the seat dials are drawn at: Large's at most. The bar's words stop growing at Medium (the tab words do), and at Extra large
 * two seats' dials at the full size are wider than the bar leaves them on a 667 pt phone, so they scroll; at Large's size they fit.
 * `withIcon`: on such a phone the other player's window icon stands in the row too (other-player/window-icon.tsx), and the dials stop at Medium's size.
 */
export function dialScale(scale: number, withIcon = false): number {
  return Math.min(scale, withIcon ? UI_SCALES.medium : UI_SCALES.large);
}
/** The first player token's diameter under a seat's label, and inside the caption with the gap after it, in points at Medium. In the caption it sits in the pill's round end, on a padding of its own, so the longest seat words ("P2 Used", "P1 Food 2") still fit whole. It overhangs the label's column, so the seat that holds it is no wider than the others and the row never moves as it passes. */
export const TOKEN_SIZE = 16;
export const CAPTION_TOKEN = 9;
export const CAPTION_TOKEN_GAP = 2;
export const CAPTION_TOKEN_PAD = { left: 1.5, right: 3 };
/** A seat's caption beside the token: "P2 · Used" gives up its dot ("P2 Used"). A number keeps it, so "P1 · 1" never reads as "P11". */
export const tokenCaption = (caption: string): string => caption.replace(/^(P\d+) \u00b7 (?=\p{L})/u, "$1 ");

// ---- The acting seat's mark (dials/acting-mark.tsx). All sizes are logical points at Medium. ----

/** The gold ring round the acting seat's dial: how far its outer edge stands past the disc (the bar has 3 pt above and below the dial), its stroke (1 pt of ground stays between it and the threat ring) and the blur of its glow. */
export const ACTING_RING = { out: 3, stroke: 2, glow: 10 };
/**
 * The gold pill behind the acting seat's label beside its dial: its padding, and how far it hangs past the label's place on each side. What it hangs over is what it pads, so the label takes the same room with it and without it and no dial moves as
 * the turn passes. On the left it stays clear of the gold ring, on the right of the next dial; `beside` is the tighter pill for a label with a mark after it (the One Ring, a hero), which keeps clear of the mark.
 */
export function actingPill(beside: boolean): { padLeft: number; padRight: number; overLeft: number; overRight: number } {
  return beside ? { padLeft: 3, padRight: 2, overLeft: 2, overRight: 3 } : { padLeft: 4, padRight: 4, overLeft: 1, overRight: 7 };
}

// ---- The caption: a scenario dial's name under its ring when the row has no room for it beside the ring (dialZones). All sizes are logical points at Medium. ----

/**
 * The caption's height, the padding either side of its words, and how far it reaches past the disc on each side. It hangs from the dial row's bottom edge by `badgeFoot`, as the change badge does, so it ends inside the bar's foot and never reaches the
 * canvas under the bar: it overlaps the disc's lower part, under the number, and the ring's foot.
 */
export const CAPTION_LINE = 12;
export const CAPTION_PAD = 4;
// The caption may fill the dial's box and the gap to its neighbor, less 2 pt, so two neighbors' captions never touch: 8 pt past the disc each side.
export const CAPTION_OVER = 8;
// The micro type (Barlow Semi Condensed 11 pt, tracked 0.4 pt) averages under 0.48 em a letter; 0.5 leaves a margin.
const CAPTION_CHAR = 0.5 * LABEL_SIZE + 0.4;
/** The widest a caption's words can be: the disc, the dial's padding either side and the gap, less 2 pt, less the caption's own padding. */
export const CAPTION_WORDS = DIAL_SIZE + 2 * CAPTION_OVER - 2 * CAPTION_PAD;
export const fitsCaption = (words: string): boolean => Math.ceil(words.length * CAPTION_CHAR) <= CAPTION_WORDS;

/** A seat's count mark ("P1 7", "P2 0/1") with a " · " between the seat and its count, so "P1 1" never reads as "P11". Any other label stays as it is. */
export function spacedSeatMark(label: string): string {
  return label.replace(/^(P\d+) (\d[\d/]*)$/, "$1 \u00b7 $2");
}

/**
 * The words a dial's caption shows: its `short` name when it has one, else its label when that fits, else the label up to the " · " that splits a name from its detail ("Gate · HP" is "Gate"). A label with no such split that is still too long
 * shows whole and shrinks to fit (table-chrome.tsx); give the dial a `short`.
 */
export function captionOf(label: string, short?: string): string {
  if (short != null && short !== "") return short;
  const spaced = spacedSeatMark(label);
  if (fitsCaption(spaced)) return spaced;
  const head = label.split(" \u00b7 ")[0] ?? label;
  return head === "" ? label : head;
}

/** The fade at the right edge of a scrolling dials row, and the room the row keeps clear of it at its end. */
export const EDGE_FADE = 28;
// The seat dial: its disc, its padding and its "P1" label (two letters at label size).
const SEAT_LABEL = Math.ceil(2 * LABEL_EM * LABEL_SIZE);
/** A seat's dial in a two-handed game: padding, disc, gap, "P1". */
export const SEAT_DIAL = 2 * DIAL_PAD + DIAL_SIZE + DIAL_LABEL_GAP + SEAT_LABEL;
/** The Heading dial's label column at its widest: the widest of "Heading", "Toward Sun" and "Toward Storm" (the change badge, with its 6 pt of padding each side), so the dial's width does not move when the badge comes and goes. */
const HEADING_WORD_W = Math.ceil(Math.max(...["Heading", "Toward Sun", "Toward Storm"].map((word) => word.length)) * LABEL_EM * LABEL_SIZE);
export const HEADING_LABEL_W = HEADING_WORD_W + 12;
/** The badge under a compact dial's disc: the widest word with 4 pt of padding each side. */
export const HEADING_BADGE_W = HEADING_WORD_W + 8;

/** The Heading dial's width: with its label column, or compact (the disc alone, the badge laid under it) while the bar scrolls. */
export function headingDialWidth(compact: boolean): number {
  return 2 * DIAL_PAD + DIAL_SIZE + (compact ? 0 : DIAL_LABEL_GAP + HEADING_LABEL_W);
}

/** How far a compact dial's badge reaches past the dial on each side. */
export const HEADING_BADGE_OVER = Math.max(0, Math.ceil((HEADING_BADGE_W - headingDialWidth(true)) / 2));

/**
 * Whether the Heading dial drops its "Heading" word and lays its badge under the disc: when the dials, with the dial at its full width, would make the left zone scroll, or would take the rail
 * below the width that shows its neighbor phases (RAIL_WIDE) where the compact dial keeps it. `others` is the width of the dials row without the Heading dial and the gap before it, in screen
 * points; the answer does not depend on the dial's own current width, so it cannot flip back and forth.
 */
export function headingCompact(bar: number, others: number, scale = 1, center = bar / 2, narrow = false): boolean {
  const full = barZones(bar, others + (DIAL_GAP + headingDialWidth(false)) * scale, scale, center);
  if (full.scroll) return true;
  const small = barZones(bar, others + (DIAL_GAP + headingDialWidth(true)) * scale, scale, center);
  return !railWide(full.rail, narrow, scale) && railWide(small.rail, narrow, scale);
}

// ---- The Island Map chip (docs/design-system-table.md, The Island Map): in the dials row right after the seat dials. ----

/** The chip's width: its 5 × 3 grid with the padding, 4 pt each side of the target, and the word "Map" with its 6 pt gap (label size) unless it is compact. */
export const MAP_WORD_W = Math.ceil(3 * LABEL_EM * LABEL_SIZE);
export function mapChipWidth(compact: boolean, cols: number = COLS): number {
  return 8 + cols * CHIP.cell + (cols - 1) * CHIP.gap + 2 * CHIP.pad + (compact ? 0 : DIAL_LABEL_GAP + MAP_WORD_W);
}

/**
 * Whether the chip drops its word "Map": when the dials, with the chip at its full width, would make the left zone scroll. `others` is the width of the dials row without the chip and the gap before it, in screen
 * points; the answer does not depend on the chip's own current width, so it cannot flip back and forth.
 */
export function chipCompact(bar: number, others: number, scale = 1, center = bar / 2, cols: number = COLS): boolean {
  return barZones(bar, others + (DIAL_GAP + mapChipWidth(false, cols)) * scale, scale, center).scroll;
}

/**
 * Where the dials row scrolls to (screen points) so the Heading dial and its badge stand whole inside the zone, clear of the fade at its right edge; 0 while the row does not scroll. `dial` is the
 * dial's left edge and width in the row, with the room its badge reaches into after it (a compact dial's, HEADING_BADGE_OVER); `content` is the row's width.
 */
export function headingOffset(zones: Pick<BarZones, "left" | "scroll">, dial: { x: number; w: number }, content: number, scale = 1): number {
  if (!zones.scroll) return 0;
  const fade = EDGE_FADE * scale;
  const wanted = dial.x + dial.w - (zones.left - fade);
  const end = Math.max(0, content + fade - zones.left);
  return Math.max(0, Math.min(wanted, end));
}

/**
 * The dial (a scenario dial, or a seat's threat dial with a warning) the scrolling row keeps whole in the zone before any other: the one that says the game is nearly lost, a critical warning first and then a near one. Null when no dial warns (the bar then keeps the Heading dial, else the current stage of several).
 */
export function warnedDialId(dials: readonly { id: string; warn?: { level: "near" | "critical" } }[], seatMarks: readonly { seat: number; warn?: { level: "near" | "critical" } }[] = []): string | null {
  // A seat's threat dial that wears a warning (its hand at 6 of 6 under Cruel Torment) counts as a scenario dial, after them, under the key `seat:<n>` (`seatDialId`).
  const all = [...dials, ...seatMarks.map((mark) => ({ id: seatDialId(mark.seat), ...(mark.warn ? { warn: mark.warn } : {}) }))];
  return (all.find((dial) => dial.warn?.level === "critical") ?? all.find((dial) => dial.warn?.level === "near"))?.id ?? null;
}

/** The key a seat's threat dial has among the dials the row measures. */
export const seatDialId = (seat: number): string => `seat:${seat}`;

/** How the dials row holds a scenario dial: every dial stands in one measuring box under its own key, `measured` for the ones the row may keep whole (the current stage of several, a dial that warns). A dial never moves in or out of a box, so a change of its warning keeps its instance. */
export function dialBoxOf(dial: { id: string; current?: boolean; warn?: object }): { key: string; measured: boolean } {
  const warned = dial.warn != null;
  return { key: dial.id, measured: dial.current === true || warned };
}

/** Whether a scroll cue shows in the room kept at the row's end: the zone scrolls and its view has not reached the end of the row. `x` is the row's offset, `view` the zone's width and `content` the row's width with its end room, in screen points. */
export function scrollCue(zones: Pick<BarZones, "scroll">, x: number, view: number, content: number, scale = 1): boolean {
  return zones.scroll && x + view < content - 2 * scale;
}

/** The pill shows the neighbor phases only when it has room, and the phone is 760 pt or wider inside the insets. */
export function railWide(rail: number, narrowScreen: boolean, scale = 1): boolean {
  return !narrowScreen && rail / scale >= RAIL_WIDE;
}
