// The Dark game card (leaf of src/campaign/feats/share): a find on dark felt. A very large numeral at the top (the score of a win, the rounds of a loss) with its caption, the feats the game earned under it as
// small badges with their names, and the text block at the lower left: the result as the eyebrow, the scenario as the name, the game on one line and the heroes on the next (a line a seat).
import { CARD_WORDS, cardDay, type GameFields } from "./card-fields.ts";
import { dateLine, markedName, modeLine, seatLines } from "./fields.ts";
import { CARD_SIZES, DARK } from "./looks.ts";
import type { Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, place, plainBlocks, stack, textHeader, textPiece, type Piece } from "./pieces.ts";
import { featStrip } from "./pieces-cards.ts";

/** The numeral and its caption, or nothing when the card has neither a score nor rounds. */
function numeralPiece(f: GameFields, x: number, width: number): Piece {
  const n = DARK.strip.numeral;
  if (!n) return { height: 0, ops: [] };
  const value = f.score ?? f.game.rounds;
  if (value === null) return { height: 0, ops: [] };
  const label = textPiece([f.score !== null ? CARD_WORDS.scoreLabel : CARD_WORDS.roundsLabel], n.label, DARK.colors.eyebrow, x, width, "left");
  const number = textPiece([String(value)], n.number, DARK.colors.name, x, width, "left");
  return stack([label, number], n.gap);
}

export function layoutGameDark(f: GameFields, size: SizeName, measure: Measure): Op[] {
  const spec = DARK;
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const g = f.game;
  const head = textHeader(CARD_WORDS.outcome[f.outcome], markedName(g.scenario), null, spec, spec.margin, inner, "left", size, measure);
  const details = plainBlocks([[modeLine(g)], seatLines(g)], spec, inner, measure);
  const text = stack([head, details], spec.gaps.conditionToDetails);
  const foot = footerPiece(dateLine(cardDay(f)), spec, inner, measure);
  const top = spec.inset[size].top;
  const footTop = H - spec.inset[size].bottom - foot.height;
  const textTop = footTop - spec.footer.gap - text.height;
  const numeral = numeralPiece(f, spec.margin, inner);
  const gap = spec.gaps.badgeToText;
  const room = textTop - gap - top - numeral.height - (numeral.height > 0 ? gap : 0);
  const strip = featStrip(f.feats, spec, spec.margin, inner, room, "left", measure);
  const upper = stack([numeral, strip], gap);
  const ops: Op[] = [{ op: "ground", look: "dark", size, x: 0, y: 0, width: W, height: H }];
  ops.push(...place(upper, top));
  ops.push(...place(text, textTop));
  ops.push(...place(foot, footTop));
  return ops;
}
