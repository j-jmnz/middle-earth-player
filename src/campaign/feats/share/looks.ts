// Every number and colour of the two looks, in one place (leaf of src/campaign/feats/share). The designer tunes a look here and touches no logic.
// Colours come from the app's tokens (src/ui/tokens.ts), copied because this folder imports nothing outside itself.
import type { FontRole, Look, SizeName } from "./ops.ts";

/** The two canvas sizes, in pixels: a post and a story. */
export const CARD_SIZES: Record<SizeName, { width: number; height: number }> = {
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

export const SIZE_NAMES: readonly SizeName[] = ["post", "story"];
export const LOOK_NAMES: readonly Look[] = ["light", "dark"];

/** "#RRGGBB" and an alpha as "rgba(r,g,b,a)". */
export function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

type TextStyle = { role: FontRole; size: number; spacing: number; lineHeight: number };

export type LookSpec = {
  colors: {
    eyebrow: string;
    name: string;
    condition: string;
    label: string;
    value: string;
    footer: string;
    /** The measuring lines and the rule. */
    line: string;
    shadow: string;
    /** The family card's meter: the earned part and the track under it. */
    meterFill: string;
    meterTrack: string;
  };
  /** The left and right margin. */
  margin: number;
  /** Space kept free at the top and the bottom of each size (a story's top and bottom sit under the app's own bars). */
  inset: Record<SizeName, { top: number; bottom: number }>;
  /** The badge's square, per size. */
  badge: Record<SizeName, number>;
  /** A badge smaller than this is left out and the space goes to the text. */
  badgeMin: number;
  /** The badge's shadow: an ellipse in the badge's box shrunk by `inset` (a share of the badge's side) at each edge, moved by dx and dy, blurred. */
  shadow: { blur: number; dx: number; dy: number; inset: number };
  /** The two measuring lines (Light): their distance from the badge, the end ticks' length and the lines' width. Null on Dark. */
  measuring: { offset: number; tick: number; width: number } | null;
  eyebrow: TextStyle & { maxLines: number };
  /** The name shrinks from `size` to `floor`, then wraps to the lines of the card's size (a story has room for one more) and is cut at the last. */
  name: TextStyle & { floor: number; step: number; maxLines: Record<SizeName, number> };
  condition: TextStyle & { maxLines: number };
  /** The scenario, heroes and game lines. On Light a label column of `labelWidth` leads each; on Dark `labelWidth` is 0 and the label size is not used. */
  details: {
    label: TextStyle;
    value: TextStyle;
    labelWidth: number;
    labelGap: number;
    maxLinesPerValue: number;
    /** Light: the rows with a label column hold at most this many value lines in all; a game that needs more sets the rows full width without the labels, as Dark does, so the badge keeps its size. */
    labelledMaxLines: number;
    rowGap: number;
    ruleWidth: number;
  };
  /** The foot: the date at the left in `dateShare` of the width, the app's line at the right, `columnGap` between; `gap` is the space above it. */
  footer: TextStyle & { gap: number; dateShare: number; columnGap: number };
  gaps: { badgeToText: number; eyebrowToName: number; nameToCondition: number; conditionToDetails: number };
  /** The share of the free height that goes above the stack (Light) or above the badge (Dark), with a game and without one. */
  freeAbove: { game: number; noGame: number; /** A game card and a family card on the story size: the block sits in the middle of the free height. */ story: number };
  /** The game card's feats earned (a grid of small badges with their names, cut to the room there is, then "and N more") and Dark's large numeral over it. */
  strip: {
    columns: number;
    /** The badge's square, per size. */
    badge: Record<SizeName, number>;
    gap: number;
    rowGap: number;
    nameGap: number;
    name: TextStyle;
    /** The lines a feat's name may take under its badge, per size (a story has room for one more). */
    nameLines: Record<SizeName, number>;
    more: TextStyle;
    heading: TextStyle;
    headingGap: number;
    /** Dark only (null on Light, which sets the score in a labelled row): the numeral, its caption and the space under it; `compact` is the numeral when the feats would otherwise have no room. */
    numeral: { number: TextStyle; label: TextStyle; gap: number; compact: TextStyle } | null;
  };
  /** The family card: the largest badge in its grid, the grid's gaps, the count with its meter and the legend of Earned and Not earned. */
  family: { badgeMax: Record<SizeName, number>; /** A family of at most `upTo` feats draws them larger, up to `max`. */ few: { upTo: number; max: Record<SizeName, number> }; /** The opacity of a badge not earned: Dark lifts it so it reads on the felt. */ dimAlpha: number; badgeMin: number; gap: number; count: TextStyle; countGap: number; meter: { height: number; gap: number }; legend: { badge: number; gap: number; itemGap: number; text: TextStyle }; gridGap: number };
};

/** How much of a dimmed badge shows (a feat not earned on a family card): the app and the bot draw it at this opacity. */
export const DIMMED_ALPHA = 0.32;

const INK = "#221E17";
const INK_MUTED = "#5C4F3D";
const INK_LABEL = "#6B4E1C";
const INK_LINE = "#4A3A24";

export const LIGHT: LookSpec = {
  colors: { eyebrow: INK_LABEL, name: INK, condition: INK_MUTED, label: INK, value: INK, footer: INK_MUTED, line: rgba(INK_LINE, 0.25), shadow: rgba(INK_LINE, 0.4), meterFill: INK_LABEL, meterTrack: rgba(INK_LINE, 0.2) },
  margin: 96,
  inset: { post: { top: 88, bottom: 76 }, story: { top: 250, bottom: 250 } },
  badge: { post: 580, story: 740 },
  badgeMin: 140,
  shadow: { blur: 36, dx: 0, dy: 26, inset: 0.04 },
  measuring: { offset: 40, tick: 22, width: 2 },
  eyebrow: { role: "bodySemi", size: 32, spacing: 6, lineHeight: 42, maxLines: 2 },
  name: { role: "display", size: 96, spacing: 0, lineHeight: 108, floor: 60, step: 4, maxLines: { post: 2, story: 3 } },
  condition: { role: "body", size: 40, spacing: 0, lineHeight: 54, maxLines: 4 },
  details: {
    label: { role: "bodySemi", size: 28, spacing: 4, lineHeight: 46 },
    value: { role: "bodySemi", size: 36, spacing: 0, lineHeight: 46 },
    labelWidth: 230,
    labelGap: 24,
    maxLinesPerValue: 3,
    labelledMaxLines: 6,
    rowGap: 18,
    ruleWidth: 2,
  },
  footer: { role: "body", size: 30, spacing: 0, lineHeight: 40, gap: 48, dateShare: 0.4, columnGap: 24 },
  gaps: { badgeToText: 48, eyebrowToName: 20, nameToCondition: 24, conditionToDetails: 40 },
  freeAbove: { game: 0.35, noGame: 0.5, story: 0.5 },
  strip: {
    columns: 4,
    badge: { post: 168, story: 200 },
    gap: 24,
    rowGap: 30,
    nameGap: 12,
    name: { role: "bodySemi", size: 28, spacing: 0, lineHeight: 34 },
    nameLines: { post: 2, story: 3 },
    more: { role: "bodySemi", size: 28, spacing: 0, lineHeight: 36 },
    heading: { role: "bodySemi", size: 28, spacing: 4, lineHeight: 46 },
    headingGap: 14,
    numeral: null,
  },
  family: {
    badgeMax: { post: 300, story: 340 },
    few: { upTo: 4, max: { post: 420, story: 520 } },
    dimAlpha: 0.32,
    badgeMin: 96,
    gap: 22,
    gridGap: 26,
    count: { role: "display", size: 56, spacing: 0, lineHeight: 68 },
    countGap: 22,
    meter: { height: 16, gap: 36 },
    legend: { badge: 44, gap: 12, itemGap: 48, text: { role: "bodySemi", size: 30, spacing: 0, lineHeight: 44 } },
  },
};

export const DARK: LookSpec = {
  colors: { eyebrow: "#8FA894", name: "#EEF2EC", condition: "#A6ADB5", label: "#A6ADB5", value: "#EEF2EC", footer: "#A6ADB5", line: rgba("#A6ADB5", 0.25), shadow: rgba("#000000", 0.7), meterFill: "#8FA894", meterTrack: rgba("#A6ADB5", 0.22) },
  margin: 96,
  inset: { post: { top: 88, bottom: 76 }, story: { top: 250, bottom: 250 } },
  badge: { post: 640, story: 740 },
  badgeMin: 140,
  shadow: { blur: 48, dx: 0, dy: 34, inset: 0.04 },
  measuring: null,
  eyebrow: { role: "bodySemi", size: 32, spacing: 6, lineHeight: 42, maxLines: 2 },
  name: { role: "display", size: 116, spacing: 0, lineHeight: 128, floor: 64, step: 4, maxLines: { post: 2, story: 3 } },
  condition: { role: "body", size: 40, spacing: 0, lineHeight: 54, maxLines: 4 },
  details: {
    label: { role: "bodySemi", size: 28, spacing: 4, lineHeight: 46 },
    value: { role: "bodySemi", size: 36, spacing: 0, lineHeight: 46 },
    labelWidth: 0,
    labelGap: 0,
    maxLinesPerValue: 2,
    labelledMaxLines: 0,
    rowGap: 12,
    ruleWidth: 0,
  },
  footer: { role: "body", size: 30, spacing: 0, lineHeight: 40, gap: 56, dateShare: 0.4, columnGap: 24 },
  gaps: { badgeToText: 44, eyebrowToName: 20, nameToCondition: 24, conditionToDetails: 40 },
  freeAbove: { game: 0.4, noGame: 0.4, story: 0.5 },
  strip: {
    columns: 4,
    badge: { post: 184, story: 200 },
    gap: 24,
    rowGap: 30,
    nameGap: 12,
    name: { role: "bodySemi", size: 28, spacing: 0, lineHeight: 34 },
    nameLines: { post: 2, story: 3 },
    more: { role: "bodySemi", size: 28, spacing: 0, lineHeight: 36 },
    heading: { role: "bodySemi", size: 28, spacing: 4, lineHeight: 46 },
    headingGap: 14,
    numeral: { number: { role: "display", size: 240, spacing: 0, lineHeight: 250 }, label: { role: "bodySemi", size: 28, spacing: 4, lineHeight: 40 }, gap: 8, compact: { role: "display", size: 120, spacing: 0, lineHeight: 130 } },
  },
  family: {
    badgeMax: { post: 300, story: 340 },
    few: { upTo: 4, max: { post: 420, story: 520 } },
    dimAlpha: 0.5,
    badgeMin: 96,
    gap: 22,
    gridGap: 26,
    count: { role: "display", size: 72, spacing: 0, lineHeight: 84 },
    countGap: 22,
    meter: { height: 16, gap: 36 },
    legend: { badge: 44, gap: 12, itemGap: 48, text: { role: "bodySemi", size: 30, spacing: 0, lineHeight: 44 } },
  },
};

export const LOOKS: Record<Look, LookSpec> = { light: LIGHT, dark: DARK };

// Where a baseline sits in a line box: the glyphs' top is this share of the size above it.
export const ASCENT = 0.8;
