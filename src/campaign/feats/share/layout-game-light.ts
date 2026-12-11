// The Light game card (leaf of src/campaign/feats/share): a museum record on parchment. The result as the eyebrow, the scenario as the name, a rule, labelled rows for the score, the game and the heroes,
// a second rule and the feats the game earned as small badges with their names. No large badge: the game is the find.
import { block } from "./fit.ts";
import { CARD_WORDS, cardDay, scoreWords, type GameFields } from "./card-fields.ts";
import { SHARE_WORDS, dateLine, markedName, modeLine, seatLines } from "./fields.ts";
import { CARD_SIZES, LIGHT } from "./looks.ts";
import type { Measure, Op, SizeName } from "./ops.ts";
import { footerPiece, labelledRow, place, plainBlocks, stack, textHeader, textPiece, widthOf, type Piece } from "./pieces.ts";
import { featStrip } from "./pieces-cards.ts";

const rule = (spec: typeof LIGHT, width: number): Piece => ({ height: spec.details.ruleWidth, ops: [{ op: "line", x1: spec.margin, y1: 0, x2: width - spec.margin, y2: 0, width: spec.details.ruleWidth, color: spec.colors.line }] });

export function layoutGameLight(f: GameFields, size: SizeName, measure: Measure): Op[] {
  const spec = LIGHT;
  const { width: W, height: H } = CARD_SIZES[size];
  const inner = W - 2 * spec.margin;
  const d = spec.details;
  const g = f.game;
  const head = textHeader(CARD_WORDS.outcome[f.outcome], markedName(g.scenario), null, spec, W / 2, inner, "centre", size, measure);
  // The rows with a label column; a game that needs more lines than the look allows is set full width with no labels.
  const valueWidth = inner - d.labelWidth - d.labelGap;
  const w = widthOf(measure, d.value, d.value.size);
  const lines = (t: string) => block(t, valueWidth, d.maxLinesPerValue, w);
  const game = lines(modeLine(g));
  const heroes = seatLines(g).flatMap(lines);
  const labelled = game.length + heroes.length + (f.score === null ? 0 : 1) <= d.labelledMaxLines;
  const rows: Piece = labelled
    ? stack(
        [
          ...(f.score === null ? [] : [labelledRow(CARD_WORDS.scoreLabel, [String(f.score)], spec, inner, measure)]),
          labelledRow(SHARE_WORDS.gameLabel, game, spec, inner, measure),
          labelledRow(SHARE_WORDS.heroesLabel, heroes, spec, inner, measure),
        ],
        d.rowGap,
      )
    : plainBlocks([...(f.score === null ? [] : [[scoreWords(f.score)]]), [modeLine(g)], seatLines(g)], spec, inner, measure);
  const foot = footerPiece(dateLine(cardDay(f)), spec, inner, measure);
  const top = spec.inset[size].top;
  const regionBottom = H - spec.inset[size].bottom - foot.height - spec.footer.gap;
  const gap = spec.gaps.conditionToDetails;
  const above = stack([head, rule(spec, W), rows], gap);
  const s = spec.strip;
  const heading = textPiece([CARD_WORDS.featsLabel], s.heading, spec.colors.label, spec.margin, inner, "left");
  const room = regionBottom - top - above.height - gap - rule(spec, W).height - gap - heading.height - s.headingGap;
  const strip = featStrip(f.feats, spec, size, spec.margin, inner, room, "centre", measure);
  const below = strip.height > 0 ? stack([rule(spec, W), stack([heading, strip], s.headingGap)], gap) : { height: 0, ops: [] };
  const text = stack([above, below], gap);
  const free = Math.max(0, regionBottom - top - text.height);
  const ops: Op[] = [{ op: "ground", look: "light", size, x: 0, y: 0, width: W, height: H }];
  ops.push(...place(text, top + free * spec.freeAbove.game));
  ops.push(...place(foot, H - spec.inset[size].bottom - foot.height));
  return ops;
}
