// The Dark card: a find on dark felt under one cool light (leaf of src/campaign/feats/share). A very large badge with its shadow near the top;
// the text block at the left near the bottom: eyebrow, name, condition, the game on one line and the heroes on the next (a line a seat).
import { dateLine, type ShareFields } from "./fields.ts";
import { CARD_SIZES, DARK } from "./looks.ts";
import type { Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, headerPiece, place, plainDetails, shadowOf, stack } from "./pieces.ts";

export function layoutDark(f: ShareFields, size: SizeName, measure: Measure): Op[] {
  const spec = DARK;
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const head = headerPiece(f, spec, spec.margin, inner, "left", size, measure);
  const details = plainDetails(f, spec, inner, measure);
  const text = f.game ? stack([head, details], spec.gaps.conditionToDetails) : head;
  const foot = footerPiece(dateLine(f.earnedOn), spec, inner, measure);
  const top = spec.inset[size].top;
  const footTop = H - spec.inset[size].bottom - foot.height;
  const textTop = footTop - spec.footer.gap - text.height;
  const room = textTop - spec.gaps.badgeToText - top;
  const badge = Math.min(spec.badge[size], room);
  const ops: Op[] = [{ op: "ground", look: "dark", size, x: 0, y: 0, width: W, height: H }];
  if (badge >= spec.badgeMin) {
    const by = top + (room - badge) * (f.game ? spec.freeAbove.game : spec.freeAbove.noGame);
    const bx = (W - badge) / 2;
    ops.push(shadowOf(bx, by, badge, spec));
    ops.push({ op: "badge", source: f.kind, badge: f.badge, x: bx, y: by, size: badge });
  }
  ops.push(...place(text, textTop));
  ops.push(...place(foot, footTop));
  return ops;
}
