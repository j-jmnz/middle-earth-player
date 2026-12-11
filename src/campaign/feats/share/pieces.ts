// Pieces of the card (leaf of src/campaign/feats/share): a block of ops with a height, its y measured from its own top. Stacked and then
// shifted into place, so the rules of spacing are written once for both looks.
import { balancedBlock, block, ellipsize, fitName, markedBlock } from "./fit.ts";
import { ASCENT, type LookSpec } from "./looks.ts";
import { SHARE_WORDS, eyebrowOf, gameLine, markParts, seatLines, type ShareFields, type ShareName } from "./fields.ts";
import type { Align, FontRole, Measure, Op, ShadowOp, SizeName } from "./ops.ts";

export type Piece = { height: number; ops: Op[] };

/** A piece's ops moved down by `dy`. */
export function place(piece: Piece, dy: number): Op[] {
  return piece.ops.map((o) => {
    if (o.op === "line") return { ...o, y1: o.y1 + dy, y2: o.y2 + dy };
    return { ...o, y: o.y + dy };
  });
}

/** Pieces one under another with `gap` between them. A piece with no height is skipped. */
export function stack(pieces: Piece[], gap: number | number[]): Piece {
  const ops: Op[] = [];
  let y = 0;
  let first = true;
  pieces.forEach((p, i) => {
    if (p.height === 0 && p.ops.length === 0) return;
    if (!first) y += typeof gap === "number" ? gap : (gap[i - 1] ?? 0);
    first = false;
    ops.push(...place(p, y));
    y += p.height;
  });
  return { height: y, ops };
}

export type Style = { role: FontRole; size: number; spacing: number; lineHeight: number };

/** Lines of text one under another in a box starting at `x`; `x` is the left edge, the centre or the right edge by `align`. `ref` sets the baseline as for a line of that size, so a small label shares a baseline with a larger value. */
export function textPiece(lines: string[], s: Style, color: string, x: number, maxWidth: number, align: Align, ref?: number): Piece {
  const r = ref ?? s.size;
  const ops: Op[] = lines.map((text, i) => ({
    op: "text",
    text,
    role: s.role,
    size: s.size,
    color,
    x,
    y: i * s.lineHeight + (s.lineHeight - r) / 2 + r * ASCENT,
    maxWidth,
    align,
    letterSpacing: s.spacing,
  }));
  return { height: lines.length * s.lineHeight, ops };
}

/** A line of measuring text bound to a role, size and spacing. */
export function widthOf(measure: Measure, s: { role: FontRole; spacing: number }, size: number): (t: string) => number {
  return (t) => measure(t, s.role, size, s.spacing);
}

/** The eyebrow, the name and the condition of a card, each fitted: the eyebrow wrapped to near-equal lines and cut at two, the name shrunk, wrapped and cut (at the lines the size allows), the condition cut to four (none when null). */
export function textHeader(eyebrowText: string, nameText: string | ShareName, conditionText: string | null, spec: LookSpec, x: number, maxWidth: number, align: Align, size: SizeName, measure: Measure, extraNameLines: number = 0): Piece {
  const e = spec.eyebrow;
  const eyebrow = textPiece(balancedBlock(eyebrowText, maxWidth, e.maxLines, widthOf(measure, e, e.size)), e, spec.colors.eyebrow, x, maxWidth, align);
  const n = spec.name;
  const [nameOnly, mark] = typeof nameText === "string" ? [nameText, ""] : markParts(nameText);
  const fit = fitName(nameOnly, maxWidth, { ...n, maxLines: n.maxLines[size] + extraNameLines }, (px) => widthOf(measure, n, px), mark);
  const name = textPiece(fit.lines, { ...n, size: fit.size, lineHeight: Math.round((n.lineHeight * fit.size) / n.size) }, spec.colors.name, x, maxWidth, align);
  if (conditionText === null) return stack([eyebrow, name], spec.gaps.eyebrowToName);
  const c = spec.condition;
  const condition = textPiece(block(conditionText, maxWidth, c.maxLines, widthOf(measure, c, c.size)), c, spec.colors.condition, x, maxWidth, align);
  return stack([eyebrow, name, condition], [spec.gaps.eyebrowToName, spec.gaps.nameToCondition]);
}

/** The header of a feat or a printed achievement. */
export function headerPiece(f: ShareFields, spec: LookSpec, x: number, maxWidth: number, align: Align, size: SizeName, measure: Measure): Piece {
  return textHeader(eyebrowOf(f), f.name, f.condition, spec, x, maxWidth, align, size, measure);
}

/** The foot: the date at the left and the app's line at the right, on one baseline. */
export function footerPiece(date: string, spec: LookSpec, inner: number, measure: Measure): Piece {
  const f = spec.footer;
  const w = widthOf(measure, f, f.size);
  const dateWidth = Math.floor(inner * f.dateShare);
  const brandWidth = inner - dateWidth - f.columnGap;
  const left = textPiece([ellipsize(date, dateWidth, w)], f, spec.colors.footer, spec.margin, dateWidth, "left");
  const right = textPiece([ellipsize(SHARE_WORDS.brand, brandWidth, w)], f, spec.colors.footer, spec.margin + inner, brandWidth, "right");
  return { height: f.lineHeight, ops: [...left.ops, ...right.ops] };
}

/** The badge's shadow: an ellipse in the badge's box shrunk by the look's inset, so the op's box is the ellipse's own. */
export function shadowOf(x: number, y: number, badge: number, spec: LookSpec): ShadowOp {
  const s = spec.shadow;
  const inset = badge * s.inset;
  return { op: "shadow", x: x + inset, y: y + inset, width: badge - 2 * inset, height: badge - 2 * inset, dx: s.dx, dy: s.dy, blur: s.blur, color: spec.colors.shadow };
}

/** Blocks of text without labels, full width, one under another: each group's texts are wrapped to the look's lines for a value and set together. */
export function plainBlocks(groups: string[][], spec: LookSpec, inner: number, measure: Measure, scenario?: ShareName): Piece {
  const d = spec.details;
  const w = widthOf(measure, d.value, d.value.size);
  // A text that starts with a fan-made scenario's name and mark is cut inside the name, before the mark (a game line "<scenario> (fan-made) · Two-handed ...").
  const [scenarioName, scenarioMark] = scenario ? markParts(scenario) : ["", ""];
  const lines = (t: string): string[] => {
    const cut = block(t, inner, d.maxLinesPerValue, w);
    if (scenarioMark === "" || !t.startsWith(scenarioName + scenarioMark) || cut.join(" ").includes(scenarioMark)) return cut;
    const rest = t.slice(scenarioName.length + scenarioMark.length);
    const head = markedBlock(scenarioName, scenarioMark, inner, d.maxLinesPerValue, w);
    return [...head, ...block(rest.replace(/^\s*·\s*/, ""), inner, Math.max(1, d.maxLinesPerValue - head.length), w)].slice(0, d.maxLinesPerValue);
  };
  const piece = (texts: string[]) => textPiece(texts.flatMap(lines), d.value, spec.colors.value, spec.margin, inner, "left");
  return stack(groups.map(piece), d.rowGap);
}

/** The game and the heroes without labels, full width: the game on one block, then a block of the seats' lines (a line a seat). Dark's rows, and Light's when a label column would make them too tall. */
export function plainDetails(f: ShareFields, spec: LookSpec, inner: number, measure: Measure): Piece {
  const g = f.game;
  if (!g) return { height: 0, ops: [] };
  return plainBlocks([[gameLine(g)], seatLines(g)], spec, inner, measure, g.scenario);
}

/** One row: the label in the left column on the baseline of the value's first line, the value lines in the right column. */
export function labelledRow(label: string, valueLines: string[], spec: LookSpec, inner: number, measure: Measure): Piece {
  const d = spec.details;
  const valueX = spec.margin + d.labelWidth + d.labelGap;
  const value = textPiece(valueLines, d.value, spec.colors.value, valueX, spec.margin + inner - valueX, "left");
  const text = widthOf(measure, d.label, d.label.size);
  const lab = textPiece([ellipsize(label, d.labelWidth, text)], d.label, spec.colors.label, spec.margin, d.labelWidth, "left", d.value.size);
  return { height: value.height, ops: [...lab.ops, ...value.ops] };
}
