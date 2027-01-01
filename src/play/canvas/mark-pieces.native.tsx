// The pills and marks a card carries on the table, drawn over its piece (pieces.native.tsx): its combat number, an option
// or place mark, a staging tag, the engagement cost, a delayed effect, an attacker, and the mark between an enemy and the
// characters fighting it, the count pills of a stack and a loot band, and the Sailing success medallion (docs/design-system-table.md).
import { Circle, Group, Image, Line, RoundedRect, Text, type SkFont, type SkImage, vec } from "@shopify/react-native-skia";

import { medallionAt } from "../layout/look-strip.ts";
import { medallionCount } from "../words/scenarios/sea.ts";
import { cardCorner } from "../../ui/card-corner.ts";
import { moreText, type CardEffects, type CombatNumber } from "../cards/card-effects.ts";
import { chipWidth } from "./pills/stat-tick.ts";
import { MUST_COMMIT_WORD } from "../cards/flags/card-flags.ts";
import { DETERMINED_WORD } from "../words/scenarios/angmar/wastes-table.ts";
import { BLANK_WORD } from "../words/card-bars.ts";
import { CHAMPION_WORD } from "../words/scenarios/haradrim/umbar-table.ts";
import { SHIELD_WORD } from "../words/scenarios/against-the-shadow/vale.ts";
import { type IconName } from "../../ui/icon-map.ts";
import { glyphCells, type PlaceMark } from "../store/island-place.ts";
import { COLS, ROWS } from "../dream-chaser/island-table.ts";
import type { CardSlot, CombatMark, Rect } from "../layout/layout.ts";
import { STAGE_APART_WORD, type StagePill } from "../words/scenarios/stormcaller.ts";
import type { OptionMark } from "../choice/sheet-types.ts";
import { currentMark } from "./current-mark.ts";
import { apartPlateY, STAGE_MARK_H } from "./stage-marks.ts";
import { badgeRoom, crossedBy, type CoveredBand, type FootBox, hiddenBadges, footPillSpan, lonePick, loneRow, MORE_W, pillFits } from "./badge-room.ts";
import { MorePill } from "./pills/more-pill.native.tsx";
import { ALSO_PILL, alsoPillPlan } from "./also/also-mark.ts";
import { TOKEN } from "./token-spots.ts";
import { UnderGlyph } from "./glyphs/under-glyph.native.tsx";
import { STRIP, snugUnderBox, underMarkBox, underMarkText, type UnderBox } from "./under-mark.ts";
import { withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import { CanvasIcon, BADGE_H, type Fonts, type TokenImages } from "./pieces.native.tsx";

/**
 * The number a card brings to the enemy attacks, at its foot where a committed character's willpower stands (user request,
 * 2026-11-01): an enemy's attack on a threat-red pill, a character's defense on an accent pill, each with its icon. The value counts
 * every effect; the effect pills down the card's left edge still say what changed it.
 */
export function CombatPill({ rect, combat, resources, visible, fonts, t, s }: { rect: Rect; combat: CombatNumber; resources: number; visible: number; fonts: Fonts; t: TableTokens; s: number }) {
  const { x, y, h } = rect;
  const pill = BADGE_H * s;
  const text = String(combat.value);
  const span = footPillSpan(visible, 18 * s + fonts.badge.getTextWidth(text) + 5 * s, resources, s);
  const { width } = span;
  const left = x + span.left;
  const top = y + h - pill - 3 * s;
  const attack = combat.stat === "attack";
  const ink = attack ? t.onThreatPill : t.onAccent;
  return (
    <Group>
      <RoundedRect x={left} y={top} width={width} height={pill} r={pill / 2} color={attack ? t.threat : t.accent} />
      <RoundedRect x={left} y={top} width={width} height={pill} r={pill / 2} color={attack ? t.danger : t.night} style="stroke" strokeWidth={1 * s} />
      <CanvasIcon name={combat.stat} x={left + 3 * s} y={top + 2 * s} size={11 * s} color={ink} />
      <Text x={left + 17 * s} y={top + 11.5 * s} text={text} font={fonts.badge} color={ink} />
    </Group>
  );
}

/**
 * The mark of effects a covered card has no room to list: its row gives way to the pill at its foot (a committed hero's Willpower pill, a defender's or attacker's combat pill; `footStop`), so the round pill stands over that pill's upper right corner and the player knows to tap.
 * `end` is the pill's right end (x), `visible` the width the next card leaves.
 */
export function FootMore({ rect, end, visible, t, s }: { rect: Rect; end: number; visible: number; t: TableTokens; s: number }) {
  const left = Math.min(end - 4 * s, rect.x + visible - MORE_W * s - 1 * s);
  // Over the pill's upper right corner, so its number stays readable.
  return <MorePill x={left} y={rect.y + rect.h - BADGE_H * s - 3 * s - 9 * s} t={t} s={s} />;
}

/**
 * A number on a pill at a card's foot, upright like the tokens: the token art (or an icon) and the number, threat red with a
 * danger edge when `danger`, night with a hairline otherwise. `lift` raises it above the token row, clear of the resource
 * count a character may hold.
 */
function FootPill({ rect, image, icon, value, danger, lift, fonts, t, s }: { rect: Rect; image: SkImage | null; icon: IconName; value: number | string; danger: boolean; lift: boolean; fonts: Fonts; t: TableTokens; s: number }) {
  const { x, y, w, h } = rect;
  const text = String(value);
  const token = TOKEN * s;
  const words = fonts.badge.getTextWidth(text);
  // The pill stays inside the card: when the art and the number do not fit its width, the number stands alone.
  const art = token + words + 8 * s <= w - 4 * s;
  const width = art ? token + words + 8 * s : Math.min(words + 10 * s, w - 4 * s);
  const left = x + (w - width) / 2;
  const top = y + h - token - 4 * s - (lift ? token + 2 * s : 0);
  return (
    <Group>
      <RoundedRect x={left} y={top} width={width} height={token} r={token / 2} color={danger ? t.threat : t.night} />
      <RoundedRect x={left} y={top} width={width} height={token} r={token / 2} color={danger ? t.danger : t.hairline} style="stroke" strokeWidth={1 * s} />
      {art && image ? <Image image={image} x={left + 1 * s} y={top + 1 * s} width={token - 2 * s} height={token - 2 * s} fit="contain" /> : null}
      {art && !image ? <CanvasIcon name={icon} x={left + 3 * s} y={top + 3 * s} size={token - 6 * s} color={danger ? t.onThreatPill : t.bone} /> : null}
      <Text x={art ? left + token + 2 * s : left + (width - words) / 2} y={top + token - 5 * s} text={text} font={fonts.badge} color={danger ? t.onThreatPill : t.bone} />
    </Group>
  );
}

/** A number the open pick draws on a card it asks about: the damage a defender would take, before the shadow card. */
export function OptionMarkView({ rect, mark, fonts, images, t, s }: { rect: Rect; mark: OptionMark; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  return <FootPill rect={rect} image={mark.icon === "damage" ? images.damage : null} icon={mark.icon} value={mark.value} danger={mark.danger} lift fonts={fonts} t={t} s={s} />;
}

type UnderMarkProps = { text: string; loses: boolean; count?: number; countText?: string; clearName?: true; startAt?: true; belowName?: true; short?: string; glyph?: "frost"; snug?: true };

/** The words and the box of a card's held or counted pill (`UnderMarkView`; the effect pills read the box to stand beside it, `footChipPlan`), or null when no words fit the card. */
export function underBoxOf(rect: Rect, mark: UnderMarkProps, sideways: boolean, strip: boolean, stripRow: boolean, stripRight: number | null, nameRows: number | undefined, fonts: Fonts, s: number, stripBare?: boolean, banded?: boolean): { words: string; count: string; box: UnderBox } | null {
  // Captured cards (a `count`) stand a row above the foot, clear of the engagement cost, the combat number and the quest strip; where "3 captured" does not fit, a facedown-card glyph and the bare count stand in.
  const counted = mark.count != null;
  const count = mark.countText ?? String(mark.count ?? "");
  const snug = banded === true && mark.snug === true ? snugUnderBox(rect, fonts.badge.getTextWidth(mark.text), s) : null;
  if (snug != null) return { words: mark.text, count, box: snug };
  // A pill with no count whose words are wider than the card says the short form (a name alone), or nothing, so the text stays inside its outline.
  const words = underMarkText(mark, fonts.badge.getTextWidth(mark.text), fonts.badge.getTextWidth(mark.short ?? ""), rect.w, s);
  if (words == null) return null;
  const box = underMarkBox(rect, fonts.badge.getTextWidth(words), fonts.badge.getTextWidth(count), s, { counted, atEnd: sideways && mark.clearName === true, strip, stripRow, stripRight, stripBare: stripBare === true, belowName: mark.belowName === true, startAt: mark.startAt === true, ...(nameRows != null ? { nameRows } : {}) });
  return { words, count, box };
}

/**
 * The cards underneath The Havens Burn against the number that loses the game: a night pill at the card's foot with the short count ("2/5"), threat red when the next card placed under it loses (11038:A:2).
 * The count is short on purpose: it stays inside the card at every size (the full sentence is in the preview and the screen reader's line). Only the count is shown, never which cards are underneath.
 */
export function UnderMarkView({ rect, mark, sideways, strip, stripRow, stripRight, stripBare, banded, nameRows, fonts, t, s }: { rect: Rect; mark: UnderMarkProps; sideways: boolean; strip: boolean; stripRow: boolean; stripRight: number | null; stripBare?: boolean; banded?: boolean; nameRows?: number; fonts: Fonts; t: TableTokens; s: number }) {
  const under = underBoxOf(rect, mark, sideways, strip, stripRow, stripRight, nameRows, fonts, s, stripBare, banded);
  if (under == null) return null;
  const { words, count, box } = under;
  // A count in the strip's row (countInStrip) is a pill 2 pt shorter than the strip, its text on the strip's own baseline.
  const inStrip = box.inStrip;
  const text = box.kind === "words" ? words : count;
  const textWidth = fonts.badge.getTextWidth(text);
  const token = box.height;
  const left = box.x;
  const top = box.y;
  const glyph = box.kind === "count";
  return (
    <Group>
      <RoundedRect x={left} y={top} width={box.width} height={token} r={token / 2} color={mark.loses ? t.threat : t.night} />
      <RoundedRect x={left} y={top} width={box.width} height={token} r={token / 2} color={mark.loses ? t.danger : t.hairline} style="stroke" strokeWidth={1 * s} />
      {glyph ? <UnderGlyph kind={mark.glyph} x={left + 5 * s} y={top + (token - 10 * s) / 2} color={t.bone} s={s} /> : null}
      <Text x={glyph ? left + 5 * s + 9 * s : left + (box.width - textWidth) / 2} y={inStrip ? top + token - 2.5 * s : top + token - 5 * s} text={text} font={fonts.badge} color={mark.loses ? t.onThreatPill : t.bone} />
    </Group>
  );
}

/**
 * A location of the Island Map in the staging area: a night pill at the top of the card with the 5 × 3 glyph of the map, the card's place lit in accent and the marker's ringed (island-place.ts), so the look-alike Lost Islands
 * in the staging area are told apart without reading a row. Decoration: the preview and the row say the place in words.
 */
export function PlaceMarkView({ rect, mark, t, s }: { rect: Rect; mark: PlaceMark; t: TableTokens; s: number }) {
  const { x, y, w } = rect;
  const cell = 4 * s;
  const gap = 1 * s;
  const pad = 2 * s;
  const cols = mark.cols ?? COLS;
  const width = cols * cell + (cols - 1) * gap + 2 * pad;
  const height = ROWS * cell + (ROWS - 1) * gap + 2 * pad;
  const left = x + (w - width) / 2;
  const top = y + 3 * s;
  return (
    <Group>
      <RoundedRect x={left} y={top} width={width} height={height} r={3 * s} color={t.night} />
      {glyphCells(mark, mark.cols).flatMap((cells, row) =>
        cells.map((lit, col) => {
          const at = { x: left + pad + col * (cell + gap), y: top + pad + row * (cell + gap) };
          const marker = mark.from != null && mark.from.row === row && mark.from.col === col;
          return (
            <Group key={`${row}-${col}`}>
              <RoundedRect x={at.x} y={at.y} width={cell} height={cell} r={1 * s} color={lit ? t.accent : t.hairline} />
              {marker ? <RoundedRect x={at.x} y={at.y} width={cell} height={cell} r={1 * s} color={t.bone} style="stroke" strokeWidth={0.75 * s} /> : null}
            </Group>
          );
        }),
      )}
    </Group>
  );
}

/** An Aflame location's damage against the value that destroys it ("3/5"): the damage token art and the count on a pill at the card's foot, threat red when one more damage destroys it (dcce.aflame). */
export function FireMarkView({ rect, mark, fonts, images, t, s }: { rect: Rect; mark: { text: string; danger: boolean }; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  return <FootPill rect={rect} image={images.damage} icon="damage" value={mark.text} danger={mark.danger} lift={false} fonts={fonts} t={t} s={s} />;
}

/**
 * The current quest among the side quests in the staging area: a small accent pill with the word "Current" inside the card's top edge, upright, left of the damage token's column (mec108.side-quests-in-play); where the word does not fit, a short accent dot in its place,
 * as the foot pills drop their art. The preview and the screen reader's line say what it means.
 */
export function CurrentQuestMark({ rect, clear, fonts, t, s }: { rect: Rect; clear: number; fonts: Fonts; t: TableTokens; s: number }) {
  return <WordPill rect={rect} text="Current" clear={clear} fonts={fonts} t={t} s={s} />;
}

// The round glyph a word falls back to where it does not fit: "Determined" is a "D", the Champion of Escape from Umbar a "C", the Morgul Bodyguard that shields a Captain an "S", Desert Crossing's "Blank" a "B"; "Determination" has none (the plain dot).
const SHORT_GLYPHS: ReadonlyMap<string, string> = new Map([[DETERMINED_WORD, "D"], [CHAMPION_WORD, "C"], [SHIELD_WORD, "S"], [BLANK_WORD, "B"]]);
const shortGlyph = (word: string): string | undefined => SHORT_GLYPHS.get(word);

/** A hero or ally the Campaign Log marks determined ("Determined"), or that carries a Determination ("Determination"): the same pill as the current quest's, a character wearing neither of the other marks (mec108.campaign-log, ledger line 10172:A:1). */
export function DeterminedMarkView({ rect, word, clear, fonts, t, s }: { rect: Rect; word: string; clear: number; fonts: Fonts; t: TableTokens; s: number }) {
  // Where the word does not fit, "Determined" falls back to a round "D" and "Determination" to the plain dot, so the two differ without colour; the Champion falls back to a round "C".
  return <WordPill rect={rect} text={word} short={shortGlyph(word)} clear={clear} fonts={fonts} t={t} s={s} />;
}

/**
 * A card marked with a word that must not stand on its name at the top: the accent "Blank" pill of a card whose text box is blank (Desert Crossing, Cold from Angmar, the heroes The Long Arm of Mordor holds), the "Shield" of the Morgul Bodyguard that takes a Captain's damage and the "Champion" of Escape from Umbar. It stands in the pill column at the card's foot, as the "1 held" pill does; where the word does not fit, a round glyph ("B", "S", "C").
 * `lifted`: another mark holds the foot row (the engagement cost, a combat number, the progress strip, a held pill), so this one stands a row above it.
 */
export function BlankMarkView({ rect, word, lifted, fonts, t, s }: { rect: Rect; word: string; lifted: boolean; fonts: Fonts; t: TableTokens; s: number }) {
  const words = fonts.badge.getTextWidth(word);
  const box = underMarkBox(rect, words, 0, s, { strip: lifted });
  const fits = words + 10 * s <= rect.w - 4 * s;
  const text = fits ? word : (shortGlyph(word) ?? word.slice(0, 1));
  const width = fits ? box.width : box.height;
  const x = box.x + (box.width - width) / 2;
  const shown = fonts.badge.getTextWidth(text);
  return (
    <Group>
      <RoundedRect x={x} y={box.y} width={width} height={box.height} r={box.height / 2} color={t.accent} />
      <RoundedRect x={x} y={box.y} width={width} height={box.height} r={box.height / 2} color={t.night} style="stroke" strokeWidth={1 * s} />
      <Text x={x + (width - shown) / 2} y={box.y + box.height - 5 * s} text={text} font={fonts.badge} color={t.onAccent} />
    </Group>
  );
}

/** The owner of a hero in the staging area ("P2"): a small night chip at the card's bottom right edge, clear of the foot pills in the middle (docs/design-system-table.md, Cards). `lifted`: the foot row holds the engagement cost, so the chip stands a row above it. */
export function SeatChipView({ rect, text, lifted, top, fonts, t, s }: { rect: Rect; text: string; lifted: boolean; top?: number | null; fonts: Fonts; t: TableTokens; s: number }) {
  const words = fonts.badge.getTextWidth(text);
  const height = BADGE_H * s;
  const width = Math.min(rect.w - 4 * s, words + 8 * s);
  // A word wider than the chip is shrunk to fit it, never cut off at the card's edge.
  const k = Math.min(1, (width - 6 * s) / Math.max(words, 1));
  const x = rect.x + rect.w - width - 2 * s;
  // `top` (from the card's top): where the chip stands on a location that is also an enemy, clear of its stat pill (also-mark.ts).
  const y = top != null ? rect.y + top : rect.y + rect.h - height - 2 * s - (lifted ? TOKEN * s + 2 * s : 0);
  return (
    <Group>
      <RoundedRect x={x} y={y} width={width} height={height} r={height / 2} color={t.night} />
      <RoundedRect x={x} y={y} width={width} height={height} r={height / 2} color={t.bone} style="stroke" strokeWidth={1 * s} />
      <Group transform={[{ translateX: x + (width - words * k) / 2 }, { translateY: y + height - 5 * s }, { scale: k }]}>
        <Text x={0} y={0} text={text} font={fonts.badge} color={t.bone} />
      </Group>
    </Group>
  );
}

/** How far the widest effect badge reaches from the card's left edge, so a word pill keeps clear of the badge column (the rows are drawn by `Badges`: a stat is `chipWidth`, a flag the pill and 4 pt (the must-commit pill is a stat's width), the "more" pill its words and 12 pt, at least 24 pt). */
export function badgeReach(effects: CardEffects, fonts: Fonts, s: number, height: number, stop: number | null, width: number, covered: CoveredBand | null = null, titleRows = 1, foot: FootBox | null = null, token: { room?: number; resources: number } = { resources: 0 }): number {
  const widths = [
    ...effects.stats.map((badge) => chipWidth(badge, (words) => fonts.badge.getTextWidth(words), s)),
    ...effects.flags.map((flag) => (flag.flag === "mustCommit" ? 15 * s + fonts.badge.getTextWidth(MUST_COMMIT_WORD) + 5 * s : BADGE_H * s + 4 * s)),
  ];
  const crossed = crossedBy(token.room, Math.max(0, ...widths), token.resources, s);
  // The pill for the effects left out ("2 more") is as wide as its words and 12 pt, and is drawn when any are left out: the count is the one `Badges` draws, which depends on the room the card's height leaves.
  const left = hiddenBadges(effects.stats.length + effects.flags.length, height, s, BADGE_H * s, stop, covered, titleRows, foot, crossed);
  const shift = covered?.left ?? 0;
  // A covered card's row ends at the next card in its row (`CoveredBand.width`); words and pills wider than that room give way to the round pill, as `Badges` draws.
  const avail = covered ? covered.width - shift : width;
  const round = MORE_W * s;
  const room = badgeRoom(height, s, BADGE_H * s, { stop, covered, titleRows, pills: widths.length, foot, crossed });
  // A card with no room for a row draws no pill at all (badgeLayout).
  if (widths.length === 0 || room < 1) return 0;
  const words = left > 0 ? fonts.badge.getTextWidth(moreText(left)) + 12 * s : 0;
  const more = covered && left > 0 && !pillFits(words, s, avail) ? round : words;
  // One row for several effects: the kept chip and "N more" stand side by side (Badges), so the pills reach as far as both; `loneRow` is the one answer for both.
  if (room === 1 && widths.length > 1) {
    const keptStat = effects.stats[lonePick(effects.stats)];
    const lone = loneRow(keptStat ? widths[lonePick(effects.stats)] ?? 0 : 0, round, fonts.badge.getTextWidth(moreText(widths.length - 1)) + 12 * s, s, avail);
    if (lone.mode != null) return shift + 2 * s + Math.max(24 * s, lone.reach - 2 * s);
  }
  // A lone pill that does not fit a covered card's visible width is the round pill.
  if (covered && room === 1 && widths.length === 1 && !pillFits(widths[0] ?? 0, s, avail)) return shift + 2 * s + Math.max(24 * s, round);
  return shift + 2 * s + Math.max(24 * s, more, ...widths);
}

// An accent pill with a word inside the card's top edge, upright, clear of the effect badges' column; where the word does not fit, a short accent dot in its place (a round pill with `short` in it when the word has one).
function WordPill({ rect, text, short, clear, fonts, t, s }: { rect: Rect; text: string; short?: string; clear: number; fonts: Fonts; t: TableTokens; s: number }) {
  const words = fonts.badge.getTextWidth(text);
  const box = currentMark(rect, words, BADGE_H * s, s, clear, short != null);
  const r = Math.min(box.width, box.height) / 2;
  return (
    <Group>
      <RoundedRect x={box.x} y={box.y} width={box.width} height={box.height} r={r} color={t.accent} />
      <RoundedRect x={box.x} y={box.y} width={box.width} height={box.height} r={r} color={t.night} style="stroke" strokeWidth={1 * s} />
      {box.kind === "word" ? <Text x={box.x + (box.width - words) / 2} y={box.y + 11.5 * s} text={text} font={fonts.badge} color={t.onAccent} /> : null}
      {box.kind === "dot" && short != null ? <Text x={box.x + (box.width - fonts.badge.getTextWidth(short)) / 2} y={box.y + 11.5 * s} text={short} font={fonts.badge} color={t.onAccent} /> : null}
    </Group>
  );
}

/** A Ship location's Threat against the total that loses the game at stage 3 ("8/9"): the Threat icon and the count on a pill at the card's foot, threat red at the total (12041:B:2). */
export function ShipLossView({ rect, mark, fonts, t, s }: { rect: Rect; mark: { text: string; danger: boolean }; fonts: Fonts; t: TableTokens; s: number }) {
  return <FootPill rect={rect} image={null} icon="threat" value={mark.text} danger={mark.danger} lift={false} fonts={fonts} t={t} s={s} />;
}

/** An enemy's engagement cost in staging: threat red when the shown seat's threat engages it at the checks (rr.engagement-check). */
export function EngagementMark({ rect, cost, engages, fonts, images, t, s }: { rect: Rect; cost: number; engages: boolean; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  return <FootPill rect={rect} image={images.engagementCost} icon="threat" value={cost} danger={engages} lift={false} fonts={fonts} t={t} s={s} />;
}

/**
 * A location that is also an enemy (Secrets of the Old Forest, 307081:A:1): the Attack and Defense its printed card lacks, and its engagement cost (threat red when the shown seat's threat would engage it), on a night pill over the art, icon then number. `top` is from the card's top and clears a seat chip (also-mark.ts, alsoPlaces).
 * `banded`: a small phone's stat band already says Attack and Defense, so only the cost is left. A card too narrow for the three holds them closer, or the cost alone (alsoPillPlan).
 */
export function AlsoEnemyMark({ rect, also, banded, top: down, fonts, images, t, s }: { rect: Rect; also: { attack: number; defense: number; cost: number; engages: boolean }; banded: boolean; top: number; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  const stats: { icon: IconName; value: string; image: SkImage | null }[] = banded ? [] : [{ icon: "attack", value: String(also.attack), image: null }, { icon: "defense", value: String(also.defense), image: null }];
  stats.push({ icon: "threat", value: String(also.cost), image: images.engagementCost });
  const icon = ALSO_PILL.icon * s;
  const widths = stats.map((one) => icon + ALSO_PILL.inner * s + fonts.badge.getTextWidth(one.value));
  const plan = alsoPillPlan(rect.w, widths, s);
  const shown = stats.slice(plan.from);
  const inner = widths.slice(plan.from).reduce((sum, one) => sum + one, 0) + plan.gap * (shown.length - 1);
  const height = ALSO_PILL.height * s;
  const { width } = plan;
  const left = rect.x + (rect.w - width) / 2;
  const top = rect.y + down;
  let at = rect.x + (rect.w - inner) / 2;
  return (
    <Group>
      <RoundedRect x={left} y={top} width={width} height={height} r={height / 2} color={also.engages ? t.threat : t.night} />
      <RoundedRect x={left} y={top} width={width} height={height} r={height / 2} color={also.engages ? t.danger : t.hairline} style="stroke" strokeWidth={1 * s} />
      {shown.map((one, index) => {
        const x = at;
        at += (widths[plan.from + index] ?? 0) + plan.gap;
        return (
          <Group key={one.icon}>
            {one.image ? <Image image={one.image} x={x} y={top + (height - icon) / 2} width={icon} height={icon} fit="contain" /> : <CanvasIcon name={one.icon} x={x} y={top + (height - icon) / 2} size={icon} color={also.engages ? t.onThreatPill : t.bone} />}
            <Text x={x + icon + ALSO_PILL.inner * s} y={top + height - 3.5 * s} text={one.value} font={fonts.badge} color={also.engages ? t.onThreatPill : t.bone} />
          </Group>
        );
      })}
    </Group>
  );
}

/**
 * A card a delayed effect will act on (Sneak Attack's return): a small clock at the right edge, under the damage token and
 * the not-applied mark, clear of the effect pills down the left edge. The preview says what.
 */
export function DelayedMark({ rect, t, s }: { rect: Rect; t: TableTokens; s: number }) {
  const cx = rect.x + rect.w - 8 * s;
  const cy = rect.y + (TOKEN + 3 + 13 + 2 + 7) * s;
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={7 * s} color={t.night} />
      <Circle cx={cx} cy={cy} r={7 * s} color={t.accent} style="stroke" strokeWidth={1.5 * s} />
      <Line p1={vec(cx, cy)} p2={vec(cx, cy - 4 * s)} color={t.accent} strokeWidth={1.5 * s} />
      <Line p1={vec(cx, cy)} p2={vec(cx + 3 * s, cy)} color={t.accent} strokeWidth={1.5 * s} />
    </Group>
  );
}

/** The enemy whose attack is in progress: a threat-red edge and its attack icon at its side. */
export function AttackerMark({ rect, t, s }: { rect: Rect; t: TableTokens; s: number }) {
  const { x, y, w, h } = rect;
  return (
    <Group>
      <RoundedRect x={x - 1 * s} y={y - 1 * s} width={w + 2 * s} height={h + 2 * s} r={cardCorner(w, h) + 1 * s} color={t.threat} style="stroke" strokeWidth={3 * s} />
      <Circle cx={x + w} cy={y + h / 2} r={9 * s} color={t.night} />
      <Circle cx={x + w} cy={y + h / 2} r={9 * s} color={t.threat} style="stroke" strokeWidth={1.5 * s} />
      <CanvasIcon name="attack" x={x + w - 6 * s} y={y + h / 2 - 6 * s} size={12 * s} color={t.threat} />
    </Group>
  );
}

/**
 * The mark between an engaged enemy and the characters fighting it: a defense, an undefended hit, an attack. A fight picked
 * but not confirmed yet is drawn fainter.
 */
export function CombatMarkView({ mark, t, s }: { mark: CombatMark; t: TableTokens; s: number }) {
  const icon: IconName = mark.kind === "defense" ? "defense" : "attack";
  const color = mark.kind === "undefended" ? t.threat : t.accent;
  return (
    <Group opacity={mark.preview ? 0.7 : 1}>
      <Circle cx={mark.x} cy={mark.y} r={8 * s} color={t.night} />
      <Circle cx={mark.x} cy={mark.y} r={8 * s} color={color} style="stroke" strokeWidth={1.5 * s} />
      <CanvasIcon name={icon} x={mark.x - 5 * s} y={mark.y - 5 * s} size={10 * s} color={color} />
    </Group>
  );
}

/**
 * Where the staging area begins, and whose it is once the table is split between players: a caps tag standing at the row's left end, reading upward, clear of the
 * cards. Small in a gutter; `full`: at the font's own size in the muted ink, in the wider break after the active location on the table that shows both players.
 */
export function StagingTag({ rect, text, font, t, s, full }: { rect: Rect; text: string; font: SkFont; t: TableTokens; s: number; full?: boolean }) {
  const scale = full ? 1 : 0.7;
  return (
    <Group transform={[{ translateX: rect.x - 0.5 * s }, { translateY: rect.y + rect.h - 2 * s }, { rotate: -Math.PI / 2 }, { scale }]}>
      <Text x={0} y={0} text={text.toUpperCase()} font={font} color={full ? t.muted : t.faint} />
    </Group>
  );
}

/**
 * A tag centred under a slot. Whose active location it holds (The Mirror of Galadriel, between two players): small caps in the room the half-width slot leaves in the engagement row.
 * `full`: the words at the font's own size in the muted ink, which say which card of the shared row is the active location on the table that shows both players.
 */
export function SlotTag({ rect, text, font, t, s, full }: { rect: Rect; text: string; font: SkFont; t: TableTokens; s: number; full?: boolean }) {
  const scale = full ? 1 : 0.7;
  const width = font.getTextWidth(text) * scale;
  return (
    <Group transform={[{ translateX: rect.x + (rect.w - width) / 2 }, { translateY: rect.y + rect.h + (full ? 12 : 9) * s }, { scale }]}>
      <Text x={0} y={0} text={text} font={font} color={full ? t.muted : t.faint} />
    </Group>
  );
}

/**
 * A quest area's stage marks, upright in the part of the stage its area's cards leave uncovered (`rect`, shownBounds): the stage's pill at the lower corner, just above the progress strip ("2", "Orcs 2", threat red
 * "4/4" where filling the stage loses the game), and, while the players are at another stage, an "Apart" plate under the title band that the veil on the area's cards does not say. Neither stands over the title
 * (docs/design-system-table.md, The Stormcaller's area).
 */
export function StageMarks({ rect, pill, apart, fonts, t, s }: { rect: Rect; pill: StagePill; apart: boolean; fonts: Fonts; t: TableTokens; s: number }) {
  const height = STAGE_MARK_H * s;
  const room = rect.w - 6 * s;
  const plate = fonts.small.getTextWidth(STAGE_APART_WORD);
  const plateW = Math.min(room, plate + 8 * s);
  const pillX = rect.x + 3 * s;
  const pillY = rect.y + rect.h - STRIP * s - height - 2 * s;
  // The plate stands under the picture's title band, clear of the pill, when the card is tall enough for both; when it is not it stands just above the pill, inside the card (stage-marks.ts).
  // The pill says whose stage it is when it fits the uncovered width, and only its number when it does not.
  const text = fonts.small.getTextWidth(pill.text) + 8 * s <= room ? pill.text : pill.short;
  const words = fonts.small.getTextWidth(text);
  const pillW = Math.min(room, words + 8 * s);
  const plateX = rect.x + (rect.w - plateW) / 2;
  const plateY = apartPlateY(rect, pillY, s);
  return (
    <Group>
      <RoundedRect x={pillX} y={pillY} width={pillW} height={height} r={height / 2} color={pill.danger ? t.threat : withAlphaHex(t.night, 0.9)} />
      <RoundedRect x={pillX} y={pillY} width={pillW} height={height} r={height / 2} color={pill.danger ? t.danger : t.hairline} style="stroke" strokeWidth={1 * s} />
      <Text x={pillX + (pillW - words) / 2} y={pillY + height - 2.5 * s} text={text} font={fonts.small} color={pill.danger ? t.onThreatPill : t.bone} />
      {apart ? (
        <Group>
          <RoundedRect x={plateX} y={plateY} width={plateW} height={height} r={2 * s} color={withAlphaHex(t.night, 0.9)} />
          <RoundedRect x={plateX} y={plateY} width={plateW} height={height} r={2 * s} color={t.hairline} style="stroke" strokeWidth={1 * s} />
          <Text x={plateX + (plateW - plate) / 2} y={plateY + height - 2.5 * s} text={STAGE_APART_WORD} font={fonts.small} color={t.faint} />
        </Group>
      ) : null}
    </Group>
  );
}

/** The Sailing test's success mark on a looked-at card (dcce.sailing-tests): a 22 pt night medallion straddling its foot with the symbol in the accent, upright; "×2" beside it with two symbols. */
export function SuccessMedallion({ slot, fonts, t, s }: { slot: CardSlot; fonts: Fonts; t: TableTokens; s: number }) {
  const at = medallionAt(slot, s);
  const count = medallionCount(slot.success ?? 0);
  return (
    <Group>
      <Circle cx={at.cx} cy={at.cy} r={at.r} color={t.night} />
      <Circle cx={at.cx} cy={at.cy} r={at.r} color={t.accent} style="stroke" strokeWidth={1 * s} />
      <CanvasIcon name="sailingSuccess" x={at.cx - at.r * 0.62} y={at.cy - at.r * 0.62} size={at.r * 1.24} color={t.accent} />
      {count ? <CountPill slot={slot} text={count} fonts={fonts} t={t} s={s} /> : null}
    </Group>
  );
}

// A small night pill with a count, whole on the card at its foot's right end (the stack mark's pill): never half on the card and half on the felt.
function CountPill({ slot, text, right, fonts, t, s }: { slot: CardSlot; text: string; right?: number; fonts: Fonts; t: TableTokens; s: number }) {
  const width = fonts.small.getTextWidth(text) + 6 * s;
  const height = 10 * s;
  const x = slot.x + slot.w - width - 3 * s - (right ?? 0);
  const y = slot.y + slot.h - height;
  return (
    <Group>
      <RoundedRect x={x} y={y} width={width} height={height} r={height / 2} color={withAlphaHex(t.night, 0.9)} />
      <Text x={x + 3 * s} y={y + height - 1.5 * s} text={text} font={fonts.small} color={t.bone} />
    </Group>
  );
}

/** The count on a staging card's one peek when more than one card is under it ("×2"): a small night pill at the right end of the visible strip. */
export function StackMark({ slot, fonts, t, s }: { slot: CardSlot; fonts: Fonts; t: TableTokens; s: number }) {
  return <CountPill slot={slot} text={`×${slot.stack ?? 0}`} fonts={fonts} t={t} s={s} />;
}

/** The owner of a card in a loot pile ("P2", two-handed): a small night pill on the band, `right` from the card's right end, left of the sphere glyph and the count (the band is one peek tall, too short for the seat chip of a held strip). */
export function BandChip({ slot, text, right, fonts, t, s }: { slot: CardSlot; text: string; right: number; fonts: Fonts; t: TableTokens; s: number }) {
  return <CountPill slot={slot} text={text} right={right} fonts={fonts} t={t} s={s} />;
}
