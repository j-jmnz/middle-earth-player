// Pieces of the game card and the family card (leaf of src/campaign/feats/share): the strip of feats a game earned, the grid of a family's badges, the count's meter and the legend.
import { block } from "./fit.ts";
import { CARD_WORDS, moreWords, type CardFeat, type FamilyFeat } from "./card-fields.ts";
import type { LookSpec } from "./looks.ts";
import type { Measure, Op, SizeName } from "./ops.ts";
import { textPiece, widthOf, type Piece } from "./pieces.ts";

type Place = "left" | "centre";

/** The x where a row of `used` pixels starts in a box of `width` at `x`. */
const startOf = (x: number, width: number, used: number, place: Place): number => (place === "centre" ? x + (width - used) / 2 : x);

const NOTHING: Piece = { height: 0, ops: [] };

/**
 * The feats a game earned as small badges with their names under them, in rows of the look's columns. It takes the rows that fit `maxHeight`; what does not fit is told in one line, "and 3 more".
 * Nothing at all when not one row fits or the game earned none.
 */
export function featStrip(feats: readonly CardFeat[], spec: LookSpec, size: SizeName, x: number, width: number, maxHeight: number, place: Place, measure: Measure): Piece {
  const s = spec.strip;
  if (feats.length === 0) return NOTHING;
  const cell = (width - (s.columns - 1) * s.gap) / s.columns;
  const badge = s.badge[size];
  const nameLines = s.nameLines[size];
  const rowHeight = badge + s.nameGap + nameLines * s.name.lineHeight;
  const tall = (rows: number) => rows * rowHeight + (rows - 1) * s.rowGap;
  const rowsFor = (room: number) => Math.floor((room + s.rowGap) / (rowHeight + s.rowGap));
  const need = Math.ceil(feats.length / s.columns);
  const all = rowsFor(maxHeight) >= need;
  const rows = all ? need : rowsFor(maxHeight - s.rowGap - s.more.lineHeight);
  if (rows < 1) return NOTHING;
  const shown = feats.slice(0, rows * s.columns);
  const w = widthOf(measure, s.name, s.name.size);
  const ops: Op[] = [];
  shown.forEach((feat, i) => {
    const row = Math.floor(i / s.columns);
    const inRow = Math.min(s.columns, shown.length - row * s.columns);
    const left = startOf(x, width, inRow * cell + (inRow - 1) * s.gap, place);
    const cx = left + (i % s.columns) * (cell + s.gap) + cell / 2;
    const top = row * (rowHeight + s.rowGap);
    ops.push({ op: "badge", source: "feat", badge: feat.badge, x: cx - badge / 2, y: top, size: badge });
    const name = textPiece(block(feat.name, cell, nameLines, w), s.name, spec.colors.value, cx, cell, "centre");
    ops.push(...name.ops.map((o) => (o.op === "text" ? { ...o, y: o.y + top + badge + s.nameGap } : o)));
  });
  let height = tall(rows);
  if (!all) {
    const more = textPiece([moreWords(feats.length - shown.length)], s.more, spec.colors.condition, place === "centre" ? x + width / 2 : x, width, place);
    ops.push(...more.ops.map((o) => (o.op === "text" ? { ...o, y: o.y + height + s.rowGap } : o)));
    height += s.rowGap + s.more.lineHeight;
  }
  return { height, ops };
}

/** The size and columns of a family's grid: the largest badge that fits the width and the height, over the column counts that make rows of a tidy length. */
export function familyGrid(count: number, spec: LookSpec, size: SizeName, width: number, maxHeight: number): { columns: number; badge: number } {
  const f = spec.family;
  const badgeMax = count <= f.few.upTo ? f.few.max[size] : f.badgeMax[size];
  let best = { columns: 1, badge: 0 };
  for (let columns = 1; columns <= Math.max(1, Math.min(count, 8)); columns += 1) {
    const rows = Math.ceil(count / columns);
    const byWidth = (width - (columns - 1) * f.gap) / columns;
    const byHeight = (maxHeight - (rows - 1) * f.gap) / rows;
    const badge = Math.floor(Math.min(badgeMax, byWidth, byHeight));
    if (badge > best.badge) best = { columns, badge };
  }
  return { columns: best.columns, badge: Math.max(best.badge, 0) };
}

/** A family's badges in a grid, each earned one in colour and each other dimmed; rows are set in `place` in the box. */
export function familyBadges(feats: readonly FamilyFeat[], spec: LookSpec, x: number, width: number, grid: { columns: number; badge: number }, place: Place): Piece {
  const f = spec.family;
  const rows = Math.ceil(feats.length / grid.columns);
  const ops: Op[] = feats.map((feat, i) => {
    const row = Math.floor(i / grid.columns);
    const inRow = Math.min(grid.columns, feats.length - row * grid.columns);
    const left = startOf(x, width, inRow * grid.badge + (inRow - 1) * f.gap, place);
    const base = { op: "badge" as const, source: "feat" as const, badge: feat.badge, x: left + (i % grid.columns) * (grid.badge + f.gap), y: row * (grid.badge + f.gap), size: grid.badge };
    return feat.earned ? base : { ...base, dimmed: true, alpha: f.dimAlpha };
  });
  return { height: rows * grid.badge + (rows - 1) * f.gap, ops };
}

/** The count's meter: a track the width of the card's text and the earned part over it, each a thick line. */
export function meterPiece(earned: number, total: number, spec: LookSpec, x: number, width: number): Piece {
  const m = spec.family.meter;
  const y = m.height / 2;
  const line = (x2: number, color: string): Op => ({ op: "line", x1: x, y1: y, x2, y2: y, width: m.height, color });
  const ops = [line(x + width, spec.colors.meterTrack)];
  if (earned > 0 && total > 0) ops.push(line(x + (width * Math.min(earned, total)) / total, spec.colors.meterFill));
  return { height: m.height, ops };
}

/** The legend under the grid: a small badge in colour with "Earned" and a dimmed one with "Not earned", each only when the grid shows such a badge. Its badges are any feat's picture. */
export function legendPiece(sample: string, kinds: { earned: boolean; notEarned: boolean }, spec: LookSpec, x: number, width: number, place: Place, measure: Measure): Piece {
  const l = spec.family.legend;
  const w = widthOf(measure, l.text, l.text.size);
  const items = [
    { word: CARD_WORDS.earned, dimmed: false, shown: kinds.earned },
    { word: CARD_WORDS.notEarned, dimmed: true, shown: kinds.notEarned },
  ].filter((item) => item.shown);
  if (items.length === 0) return NOTHING;
  const widths = items.map((item) => l.badge + l.gap + w(item.word));
  const used = widths.reduce((a, b) => a + b, 0) + l.itemGap * (items.length - 1);
  let at = startOf(x, width, used, place);
  const ops: Op[] = [];
  items.forEach((item, i) => {
    const badge: Op = { op: "badge", source: "feat", badge: sample, x: at, y: (l.text.lineHeight - l.badge) / 2, size: l.badge };
    ops.push(item.dimmed ? { ...badge, dimmed: true, alpha: spec.family.dimAlpha } : badge);
    ops.push(...textPiece([item.word], l.text, spec.colors.value, at + l.badge + l.gap, w(item.word), "left").ops);
    at += (widths[i] ?? 0) + l.itemGap;
  });
  return { height: Math.max(l.text.lineHeight, l.badge), ops };
}
