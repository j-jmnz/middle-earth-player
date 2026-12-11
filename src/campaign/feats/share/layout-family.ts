// The family card (leaf of src/campaign/feats/share): one family of feats. The family's subtitle as the eyebrow, its word as the name, its own count with a meter, a grid of its badges (each one earned in colour,
// each other dimmed) and a legend of the two words. Light sets it as a museum record, centred between two rules; Dark at the left on the felt. The grid takes the largest badge that fits, so the biggest family fits.
import { cardDay, familyCount, type FamilyFields } from "./card-fields.ts";
import { dateLine } from "./fields.ts";
import { CARD_SIZES, DARK, LIGHT } from "./looks.ts";
import type { Look, Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, place, stack, textHeader, textPiece, type Piece } from "./pieces.ts";
import { familyBadges, familyGrid, legendPiece, meterPiece } from "./pieces-cards.ts";

export function layoutFamily(f: FamilyFields, look: Look, size: SizeName, measure: Measure): Op[] {
  const spec = look === "light" ? LIGHT : DARK;
  const at = look === "light" ? ("centre" as const) : ("left" as const);
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const x = at === "centre" ? W / 2 : spec.margin;
  const fam = spec.family;
  const head = textHeader(f.subtitle.toUpperCase(), f.label, null, spec, x, inner, at, size, measure);
  const count = familyCount(f);
  const countText = textPiece([count.words], fam.count, spec.colors.name, x, inner, at);
  const meter = meterPiece(count.earned, count.total, spec, spec.margin, inner);
  const rule: Piece = look === "light" ? { height: spec.details.ruleWidth, ops: [{ op: "line", x1: spec.margin, y1: 0, x2: W - spec.margin, y2: 0, width: spec.details.ruleWidth, color: spec.colors.line }] } : { height: 0, ops: [] };
  const sample = f.feats[0]?.badge ?? "";
  const earned = f.feats.some((feat) => feat.earned);
  const legend = legendPiece(sample, { earned, notEarned: f.feats.some((feat) => !feat.earned) }, spec, spec.margin, inner, at, measure);
  const foot = footerPiece(dateLine(cardDay(f)), spec, inner, measure);
  const top = spec.inset[size].top;
  const regionBottom = H - spec.inset[size].bottom - foot.height - spec.footer.gap;
  const before = stack([head, stack([countText, meter], fam.countGap), rule], fam.meter.gap);
  const room = regionBottom - top - before.height - legend.height - 2 * fam.gridGap;
  const grid = familyGrid(f.feats.length, spec, size, inner, room);
  const badges = grid.badge >= fam.badgeMin ? familyBadges(f.feats, spec, spec.margin, inner, grid, at) : { height: 0, ops: [] };
  const text = stack([before, badges, legend], fam.gridGap);
  const free = Math.max(0, regionBottom - top - text.height);
  const ops: Op[] = [{ op: "ground", look, size, x: 0, y: 0, width: W, height: H }];
  ops.push(...place(text, top + free * (size === "story" ? spec.freeAbove.story : spec.freeAbove.noGame)));
  ops.push(...place(foot, H - spec.inset[size].bottom - foot.height));
  return ops;
}
