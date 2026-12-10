// The Light card: a museum record on parchment (leaf of src/campaign/feats/share). The badge is laid down as a find with its shadow and two
// measuring lines that carry no number; under it, centred, the eyebrow, the name and the condition; then a rule and the scenario, heroes and game rows.
import { block, ellipsize } from "./fit.ts";
import { SHARE_WORDS, dateLine, markedName, modeLine, seatLines, type ShareFields } from "./fields.ts";
import { CARD_SIZES, LIGHT, type LookSpec } from "./looks.ts";
import type { LineOp, Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, headerPiece, place, plainDetails, shadowOf, stack, textPiece, widthOf, type Piece } from "./pieces.ts";

// One row: the label in the left column on the baseline of the value's first line, the value lines in the right column.
function row(label: string, valueLines: string[], spec: LookSpec, inner: number, measure: Measure): Piece {
  const d = spec.details;
  const valueX = spec.margin + d.labelWidth + d.labelGap;
  const value = textPiece(valueLines, d.value, spec.colors.value, valueX, spec.margin + inner - valueX, "left");
  const text = widthOf(measure, d.label, d.label.size);
  const lab = textPiece([ellipsize(label, d.labelWidth, text)], d.label, spec.colors.label, spec.margin, d.labelWidth, "left", d.value.size);
  return { height: value.height, ops: [...lab.ops, ...value.ops] };
}

/** The rows: scenario, heroes (one line per seat) and game, with a label column; none when there is no game. A game whose rows would need more lines than the look allows is set full width with no labels (plainDetails). */
function rowsPiece(f: ShareFields, spec: LookSpec, inner: number, measure: Measure): Piece {
  const g = f.game;
  if (!g) return { height: 0, ops: [] };
  const d = spec.details;
  const valueWidth = inner - d.labelWidth - d.labelGap;
  const w = widthOf(measure, d.value, d.value.size);
  const lines = (t: string) => block(t, valueWidth, d.maxLinesPerValue, w);
  const scenario = lines(markedName(g.scenario));
  const heroes = seatLines(g).flatMap(lines);
  const game = lines(modeLine(g));
  if (scenario.length + heroes.length + game.length > d.labelledMaxLines) return plainDetails(f, spec, inner, measure);
  const rows = [
    row(SHARE_WORDS.scenarioLabel, scenario, spec, inner, measure),
    row(SHARE_WORDS.heroesLabel, heroes, spec, inner, measure),
    row(SHARE_WORDS.gameLabel, game, spec, inner, measure),
  ];
  return stack(rows, d.rowGap);
}

function measuringLines(x: number, y: number, size: number, spec: LookSpec): LineOp[] {
  const m = spec.measuring;
  if (!m) return [];
  const c = spec.colors.line;
  const vx = x - m.offset;
  const hy = y + size + m.offset;
  const t = m.tick / 2;
  const line = (x1: number, y1: number, x2: number, y2: number): LineOp => ({ op: "line", x1, y1, x2, y2, width: m.width, color: c });
  return [
    line(vx, y, vx, y + size),
    line(vx - t, y, vx + t, y),
    line(vx - t, y + size, vx + t, y + size),
    line(x, hy, x + size, hy),
    line(x, hy - t, x, hy + t),
    line(x + size, hy - t, x + size, hy + t),
  ];
}

export function layoutLight(f: ShareFields, size: SizeName, measure: Measure): Op[] {
  const spec = LIGHT;
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const head = headerPiece(f, spec, W / 2, inner, "centre", size, measure);
  const rows = rowsPiece(f, spec, inner, measure);
  const rule: Piece = { height: spec.details.ruleWidth, ops: [{ op: "line", x1: spec.margin, y1: 0, x2: W - spec.margin, y2: 0, width: spec.details.ruleWidth, color: spec.colors.line }] };
  const text = f.game ? stack([head, rule, rows], spec.gaps.conditionToDetails) : head;
  const foot = footerPiece(dateLine(f.earnedOn), spec, inner, measure);
  const top = spec.inset[size].top;
  const regionBottom = H - spec.inset[size].bottom - foot.height - spec.footer.gap;
  const m = spec.measuring;
  const withBadge = (m ? m.offset + m.tick / 2 : 0) + spec.gaps.badgeToText + text.height;
  const room = regionBottom - top - withBadge;
  const badge = Math.min(spec.badge[size], room);
  const shown = badge >= spec.badgeMin;
  const stackH = (shown ? badge + withBadge : text.height);
  const free = Math.max(0, regionBottom - top - stackH);
  const y0 = top + free * (f.game ? spec.freeAbove.game : spec.freeAbove.noGame);
  const ops: Op[] = [{ op: "ground", look: "light", size, x: 0, y: 0, width: W, height: H }];
  let textTop = y0;
  if (shown) {
    const bx = (W - badge) / 2;
    ops.push(shadowOf(bx, y0, badge, spec));
    ops.push({ op: "badge", source: f.kind, badge: f.badge, x: bx, y: y0, size: badge });
    ops.push(...measuringLines(bx, y0, badge, spec));
    textTop = y0 + badge + (m ? m.offset + m.tick / 2 : 0) + spec.gaps.badgeToText;
  }
  ops.push(...place(text, textTop));
  ops.push(...place(foot, H - spec.inset[size].bottom - foot.height));
  return ops;
}
