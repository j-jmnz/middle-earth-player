// The Dark game card (leaf of src/campaign/feats/share): a find on dark felt. A very large numeral at the top (the score of a win; a loss has none, its rounds are in the game line) with its caption, the feats the
// game earned under it as small badges with their names, and the text block: the result as the eyebrow, the scenario as the name, the game on one line and the heroes on the next (a line a seat). A post keeps the
// numeral and feats at the top and the text at the bottom; a story sets the whole block in the middle of the free height.
import { CARD_WORDS, cardDay, type GameFields } from "./card-fields.ts";
import { dateLine, modeLine, seatLines } from "./fields.ts";
import { CARD_SIZES, DARK } from "./looks.ts";
import type { Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, place, plainBlocks, stack, textHeader, textPiece, type Piece } from "./pieces.ts";
import { featStrip } from "./pieces-cards.ts";

/** The numeral and its caption, or nothing for a loss (no score) . */
function numeralPiece(f: GameFields, x: number, width: number, compact: boolean): Piece {
  const n = DARK.strip.numeral;
  if (!n || f.score === null) return { height: 0, ops: [] };
  const label = textPiece([CARD_WORDS.scoreLabel], n.label, DARK.colors.eyebrow, x, width, "left");
  const number = textPiece([String(f.score)], compact ? n.compact : n.number, DARK.colors.name, x, width, "left");
  return stack([label, number], n.gap);
}

export function layoutGameDark(f: GameFields, size: SizeName, measure: Measure): Op[] {
  const spec = DARK;
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const g = f.game;
  const head = textHeader(CARD_WORDS.outcome[f.outcome], g.scenario, null, spec, spec.margin, inner, "left", size, measure, size === "story" ? 1 : 0);
  const details = plainBlocks([[modeLine(g)], seatLines(g)], spec, inner, measure);
  const text = stack([head, details], spec.gaps.conditionToDetails);
  const foot = footerPiece(dateLine(cardDay(f)), spec, inner, measure);
  const top = spec.inset[size].top;
  const footTop = H - spec.inset[size].bottom - foot.height;
  const region = footTop - spec.footer.gap - top;
  const textTop = footTop - spec.footer.gap - text.height;
  const gap = spec.gaps.badgeToText;
  // The numeral at its full size; when the feats would then have no room, a smaller one, and when they still have none, no numeral: the feats the game earned are on the card before the number is.
  const upperOf = (numeralSize: "full" | "compact" | "none") => {
    const numeral = numeralSize === "none" ? { height: 0, ops: [] } : numeralPiece(f, spec.margin, inner, numeralSize === "compact");
    const room = region - text.height - gap - numeral.height - (numeral.height > 0 ? gap : 0);
    return stack([numeral, featStrip(f.feats, spec, size, spec.margin, inner, room, "left", measure)], gap);
  };
  const upper = f.feats.length === 0 ? upperOf("full") : (["full", "compact", "none"] as const).map(upperOf).find((piece) => piece.ops.some((o) => o.op === "badge")) ?? upperOf("none");
  const ops: Op[] = [{ op: "ground", look: "dark", size, x: 0, y: 0, width: W, height: H }];
  if (size === "story" || upper.height === 0) {
    // The block in the middle of the free height: the numeral and feats, then the text.
    const group = upper.height > 0 ? stack([upper, text], gap) : text;
    const free = Math.max(0, region - group.height);
    ops.push(...place(group, top + free * spec.freeAbove.story));
  } else {
    ops.push(...place(upper, top));
    ops.push(...place(text, textTop));
  }
  ops.push(...place(foot, footTop));
  return ops;
}
