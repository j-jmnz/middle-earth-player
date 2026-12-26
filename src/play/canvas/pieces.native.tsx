// The pieces the table canvas draws: a card (its picture, or its name while the file is missing, or its printed back; a pile is
// pile-piece.native.tsx), the token art on a card and the effects on it. Each is a Skia group at a slot's rectangle;
// table-canvas.native.tsx places and moves them. The pills and marks over a card, and the mark between an enemy and the
// characters fighting it, are in mark-pieces.native.tsx.
import { Circle, DashPathEffect, FilterMode, Group, Image, Line, MipmapMode, Path, RoundedRect, Skia, Text, type SamplingOptions, type SkFont, type SkImage, type SkPath, vec } from "@shopify/react-native-skia";
import type { ReactElement } from "react";

import { cardCorner } from "../../ui/card-corner.ts";
import { chipText, moreText, type CardEffects } from "../cards/card-effects.ts";
import { MUST_COMMIT_WORD } from "../cards/flags/card-flags.ts";
import { SPHERE_TINT, type IconName } from "../../ui/icon-map.ts";
import { ICONS } from "../../ui/icons/generated.ts";
import { PEEK, type CardSlot, type Rect } from "../layout/layout.ts";
import { progressInStrip as progressInStripOf, type ResourceMark, stripCenterX, stripText } from "./table-canvas-views.ts";
import { badgeLayout, badgeShown, type CoveredBand, type FootBox, footChipPlan, footPillSpan, lonePick, loneRow, NAME_LINE, pillFits } from "./badge-room.ts";
import { chipWidth, TICK, tickPath } from "./stat-tick.ts";
import { sphereTokenParts, TOKEN, tokenSpot } from "./token-spots.ts";
import { stripCountBox } from "./under-mark.ts";
import { placeholderName } from "./placeholder-name.ts";
import { TEXT_FLOOR } from "../../ui/ui-scale.ts";
import { withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import { fit } from "./wrap.ts";

// Medium's sizes in points. Every piece draws them times `s`, the UI scale (ui-scale.ts, user request, 2026-10-28), which the canvas root
// hands down as a prop beside the tokens `t`: a piece does not read the scale itself. A card's corner is the card screen's share of its
// shorter side (`cardCorner`, user request, 2026-10-29); `RADIUS` is left for the shapes that are not cards (a drop zone's outline).
export const RADIUS = 6;
export const BADGE_H = 15;
// The room the count pill ("×3") keeps at the right end of a band, in points at Medium.
export const COUNT_ROOM = 22;
// A card picture is drawn at sizes other than its copy's (a hand card at rest is smaller than the scrub's lifted copy; a card moving
// grows and shrinks): linear filtering between mipmap levels, so it neither aliases when smaller nor blocks when larger.
export const PICTURE_SAMPLING: SamplingOptions = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };

// Every piece draws with the tokens of the theme in force, handed down from the canvas root as `t` (user request, 2026-10-28); a piece
// does not read the theme itself.
// Translucent night, from the token, so the palette drift test covers the canvas's veils too.
export const shadowOf = (t: TableTokens) => withAlphaHex(t.night, 0.5);
export const stripOf = (t: TableTokens) => withAlphaHex(t.night, 0.72);

// `label`: a sentence on the canvas, at the body size (a revealed card's line, motion/reveal-visit.native.tsx).
export type Fonts = { names: SkFont; numbers: SkFont; small: SkFont; badge: SkFont; label: SkFont; stat: SkFont };
export type TokenImages = { resource: SkImage | null; damage: SkImage | null; progress: SkImage | null; questPoints: SkImage | null; engagementCost: SkImage | null };
// The printed card backs (src/ui/icons, CARD_BACKS), null while the file decodes.
export type BackImages = { player: SkImage | null; encounter: SkImage | null };

// A badge's icon: the vector glyph tinted, or the token art of quest points and engagement cost as printed.
export function BadgeIcon({ name, x, y, size, color, images }: { name: IconName; x: number; y: number; size: number; color: string; images: TokenImages }) {
  const raster = name === "questPoints" ? images.questPoints : name === "engagementCost" ? images.engagementCost : null;
  if (raster) return <Image image={raster} x={x} y={y} width={size} height={size} fit="contain" />;
  return <CanvasIcon name={name} x={x} y={y} size={size} color={color} />;
}

// Each vector glyph parsed into a Skia path once, on first use. The canvas records its whole scene on every render, and a path given as its
// SVG string is parsed again each time; a parsed path is just drawn. A glyph the parser refuses stays a string (Path takes either).
const GLYPHS = new Map<IconName, SkPath>();

export function glyphOf(name: IconName, d: string): SkPath | string {
  const held = GLYPHS.get(name);
  if (held) return held;
  const made = Skia.Path.MakeFromSVGString(d);
  if (!made) return d;
  GLYPHS.set(name, made);
  return made;
}

// A game icon on the canvas: the vector glyph from ./icons/generated.ts, drawn as a Skia path, flipped from the font's
// y-up units into the box (x, y, size) and filled with one colour. A raster icon (quest points) is drawn by its caller.
export function CanvasIcon({ name, x, y, size, color }: { name: IconName; x: number; y: number; size: number; color: string }) {
  const icon = ICONS[name];
  if (icon.kind !== "vector") return null;
  const [vx, vy, vw, vh] = icon.viewBox;
  const scale = size / Math.max(vw, vh);
  return (
    <Group transform={[{ translateX: x - vx * scale }, { translateY: y - vy * scale }, { scaleX: scale }, { scaleY: -scale }]}>
      <Path path={glyphOf(name, icon.d)} color={color} />
    </Group>
  );
}

// A number that stays readable on any token art or picture: a night outline under a bone fill.
export function Outlined({ x, y, text, font, t, s, color, heavy = false }: { x: number; y: number; text: string; font: SkFont; t: TableTokens; s: number; color?: string; heavy?: boolean }) {
  const width = font.getTextWidth(text);
  return (
    <Group>
      <Text x={x - width / 2} y={y} text={text} font={font} color={t.night} style="stroke" strokeWidth={(heavy ? 4.5 : 3) * s} />
      <Text x={x - width / 2} y={y} text={text} font={font} color={color ?? t.bone} />
    </Group>
  );
}

/**
 * A card with printed text the app does not apply (src/catalog/active-text.ts): a small faint mark at its right edge, upright
 * like the tokens, on a corner no token, effect pill or other mark uses: a ring struck through. Never a band over the picture
 * and never a word on the canvas; the preview lists the lines (docs/brief.md, Three layers). Not accent, which marks the one
 * action, and not danger, which marks a refusal.
 */
export function NotAppliedMark({ rect, t, s }: { rect: Rect; t: TableTokens; s: number }) {
  // At the right edge, just under the damage token's corner; the delayed effect's clock goes under it.
  const cx = rect.x + rect.w - 8 * s;
  const cy = rect.y + (TOKEN + 3 + 6.5) * s;
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={6.5 * s} color={t.night} />
      <Circle cx={cx} cy={cy} r={4.5 * s} color={t.faint} style="stroke" strokeWidth={1.5 * s} />
      <Line p1={vec(cx - 3.2 * s, cy + 3.2 * s)} p2={vec(cx + 3.2 * s, cy - 3.2 * s)} color={t.faint} strokeWidth={1.5 * s} />
    </Group>
  );
}

/**
 * The facedown prisoner's back (01123:B:1), and a facedown Reanimated Dead's (the Threat icon: an Undead enemy): a small mark on a night disc in the middle of it, upright whatever the card does. Not accent, which marks
 * the one action, and not danger, which marks a refusal: bone, the colour of a card that is only held.
 */
export function HeldMark({ rect, icon, t, s }: { rect: Rect; icon: IconName; t: TableTokens; s: number }) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={12 * s} color={t.night} />
      <Circle cx={cx} cy={cy} r={11 * s} color={t.bone} style="stroke" strokeWidth={1.25 * s} />
      <CanvasIcon name={icon} x={cx - 6 * s} y={cy - 6 * s} size={12 * s} color={t.bone} />
    </Group>
  );
}

// A card back: the printed one, the One Ring for a player card and the Eye for an encounter card. While its file decodes,
// the player's is raised night with the accent ring, the encounter deck's night with a threat-red ring.
export function Back({ x, y, w, h, encounter, backs, t, s }: { x: number; y: number; w: number; h: number; encounter: boolean; backs: BackImages; t: TableTokens; s: number }) {
  const image = encounter ? backs.encounter : backs.player;
  const radius = cardCorner(w, h);
  if (image) {
    return (
      <Group clip={{ rect: { x, y, width: w, height: h }, rx: radius, ry: radius }}>
        <Image image={image} x={x} y={y} width={w} height={h} fit="cover" sampling={PICTURE_SAMPLING} />
      </Group>
    );
  }
  return (
    <Group>
      <RoundedRect x={x} y={y} width={w} height={h} r={radius} color={encounter ? t.night : t.raised} />
      <RoundedRect x={x + 2 * s} y={y + 2 * s} width={w - 4 * s} height={h - 4 * s} r={Math.max(0, radius - 2 * s)} color={encounter ? t.threat : t.accentLine} style="stroke" strokeWidth={1 * s} />
      <Circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) / 4} color={encounter ? t.threat : t.accent} style="stroke" strokeWidth={2 * s} />
    </Group>
  );
}

/** A thin edge round a card drawn as a name on raised night, on the themes whose picture would swallow it (`t.edge`); nothing on the others. */
export function CardEdge({ x, y, w, h, radius, t, s }: { x: number; y: number; w: number; h: number; radius: number; t: TableTokens; s: number }) {
  if (t.edge === "none") return null;
  return <RoundedRect x={x + 0.5 * s} y={y + 0.5 * s} width={w - 1 * s} height={h - 1 * s} r={Math.max(0, radius - 0.5 * s)} color={t.edge} style="stroke" strokeWidth={1 * s} />;
}

/** One card at its slot, upright: its picture, its name on raised night while the file is missing, or its back. */
export function CardBody({
  slot,
  image,
  name,
  sphere,
  fonts,
  encounterBack,
  backs,
  nameLines,
  nameFoot,
  t,
  s,
}: {
  slot: CardSlot;
  image: SkImage | null;
  name: string;
  sphere: IconName | null;
  fonts: Fonts;
  encounterBack: boolean;
  backs: BackImages;
  // How many lines the placeholder name may take (3 by default): one when effect pills stand down the left edge from 17 pt, so they never cover a second line of the name.
  nameLines?: number;
  // A sideways card: where the highest pill at its foot stands, so the name stops above it (placeholder-name.ts).
  nameFoot?: number | null;
  t: TableTokens;
  s: number;
}) {
  const { x, y, w, h } = slot;
  const radius = cardCorner(w, h);
  const bare = slot.shown != null && slot.shown < w ? 0.7 : 1;
  // The name's lines (placeholder-name.ts): shrunk to fit before they are cut, clear of the damage token, and above the foot pills of a card lying sideways.
  const placed = image || slot.faceDown ? null : placeholderName({ name, w, s, shown: slot.shown ?? null, lines: nameLines, damage: slot.damage > 0, tokenRoom: slot.tokenRoom ?? null, sideways: slot.exhausted, foot: nameFoot ?? null, measure: (text) => fonts.names.getTextWidth(text) });
  return (
    <Group>
      <RoundedRect x={x + 1 * s} y={y + 2 * s} width={w} height={h} r={radius} color={shadowOf(t)} />
      {slot.faceDown ? (
        <Back x={x} y={y} w={w} h={h} encounter={encounterBack} backs={backs} t={t} s={s} />
      ) : image ? (
        <Group clip={{ rect: { x, y, width: w, height: h }, rx: radius, ry: radius }}>
          <Image image={image} x={x} y={y} width={w} height={h} fit="cover" sampling={PICTURE_SAMPLING} />
        </Group>
      ) : (
        <Group>
          <RoundedRect x={x} y={y} width={w} height={h} r={radius} color={t.raised} />
          <CardEdge x={x} y={y} w={w} h={h} radius={radius} t={t} s={s} />
          <Group clip={{ x: x + 3 * s, y: y + 3 * s, width: bare === 1 ? w - 6 * s : (slot.shown ?? w) - 4 * s, height: h - 6 * s }}>
            {/* A card its guard lies over (`shown`) names itself smaller, in the part the guard leaves bare. */}
            <Group transform={[{ translateX: x + 5 * s }, { translateY: y + 15 * s }, { scale: placed?.scale ?? bare }]}>
              {(placed?.lines ?? []).map((line, index) => (
                <Text key={index} x={index === 0 ? (placed?.indent ?? 0) : 0} y={index * NAME_LINE * s} text={line} font={fonts.names} color={t.bone} />
              ))}
            </Group>
          </Group>
          {sphere ? <CanvasIcon name={sphere} x={x + w - 16 * s - (slot.loot === true && slot.stack != null ? COUNT_ROOM * s : 0)} y={y + h - 16 * s} size={12 * s} color={t[SPHERE_TINT[sphere] ?? "faint"]} /> : null}
        </Group>
      )}
    </Group>
  );
}

// The name on an attachment's visible band is the names face at this share of its size, and never under the text floor (docs/design-system.md, Type).
const BAND_NAME = 0.68;
// The height of a capital, as a share of the type size: the name stands with it centred in the band's 10 pt.
const CAP = 0.7;

/**
 * The short name of an attachment on the band that shows below its host (an objective a hero holds, one that hangs on an enemy): night under bone text at the left, clipped before the count pill at the right end.
 * A held character's strip (`slot.strip`, a hero, an ally or Abaan an encounter card holds) is taller and reads the name at the full names size, on the strip's upper line, over the owner chip's row (the chip stands at its foot, mark-pieces SeatChipView).
 */
export function BandName({ slot, name, clear, fonts, t, s }: { slot: CardSlot; name: string; clear?: number; fonts: Fonts; t: TableTokens; s: number }) {
  const strip = slot.strip ?? 1;
  const band = PEEK * s * strip;
  const face = fonts.names.getSize();
  const size = strip > 1 ? 1 : Math.min(1, Math.max(BAND_NAME, TEXT_FLOOR / face));
  const x = slot.x;
  const y = slot.y + slot.h - band;
  // `clear`: what a loot card keeps free at its right end, for its sphere glyph and its owner chip.
  const width = slot.w - (slot.stack != null ? COUNT_ROOM * s : 0) - (clear ?? 0);
  const text = fit(name, (width - 6 * s) / size, (line) => fonts.names.getTextWidth(line));
  // The strip's name stands in its upper part, over the owner chip's row; the one-peek band's in its middle.
  const base = strip > 1 ? 10.5 * s : (band + face * size * CAP) / 2;
  return (
    <Group clip={{ x, y, width, height: band }}>
      <Group transform={[{ translateX: x + 3 * s }, { translateY: y + base }, { scale: size }]}>
        <Text x={0} y={0} text={text} font={fonts.names} color={t.bone} />
      </Group>
    </Group>
  );
}

/**
 * The token art on a card, each with its count: resources bottom left, damage top right, progress bottom right. `rect` is
 * the card's rectangle on screen, so the tokens of an exhausted card stay upright in its sideways footprint.
 */
export function Tokens({ slot, rect, images, fonts, t, s, sphere = null, contrast = false, progressInStrip = false, resourcesHidden = false }: { slot: CardSlot; rect: Rect; images: TokenImages; fonts: Fonts; t: TableTokens; s: number; sphere?: ResourceMark | null; contrast?: boolean; progressInStrip?: boolean; resourcesHidden?: boolean }) {
  const items: { image: SkImage | null; value: number; cx: number; cy: number; fallback: string; sphere: ResourceMark | null }[] = [];
  if (slot.resources > 0 && !resourcesHidden) items.push({ image: images.resource, value: slot.resources, ...tokenSpot(rect, "resources", s), fallback: t.accent, sphere });
  if (slot.damage > 0) items.push({ image: images.damage, value: slot.damage, ...tokenSpot(rect, "damage", s, slot.tokenRoom), fallback: t.threat, sphere: null });
  if (slot.progress > 0 && !progressInStrip) items.push({ image: images.progress, value: slot.progress, ...tokenSpot(rect, "progress", s), fallback: t.bone, sphere: null });
  return (
    <Group>
      {items.map((item, index) => (
        <TokenArt key={index} image={item.image} fallback={item.fallback} cx={item.cx} cy={item.cy} value={item.value} sphere={item.sphere} fonts={fonts} t={t} s={s} contrast={contrast} />
      ))}
    </Group>
  );
}

/**
 * One token at its centre (cx, cy): the art (or a disc in `fallback` while it decodes) and its count. A resource token on a card with a
 * sphere (a hero, an ally) says its sphere by shape, not colour alone (`sphere`; rr.resource-match; user request, 2026-12-15): in place
 * of the art, a flat dark disc ringed in the sphere's colour with the sphere's glyph in pale ink, and the count in a small pill on the
 * disc's upper-right rim, all inside the token's own room (`sphereTokenParts`; docs/design-system-table.md, Tokens and effects). Shared
 * by the table's tokens and their pop (motion/token-fx.native.tsx).
 */
export function TokenArt({ image, fallback, cx, cy, value, sphere, fonts, t, s, contrast }: { image: SkImage | null; fallback: string; cx: number; cy: number; value: number; sphere: ResourceMark | null; fonts: Fonts; t: TableTokens; s: number; contrast: boolean }) {
  const size = TOKEN * s;
  const text = String(value);
  if (sphere) {
    const { disc, glyph, pill } = sphereTokenParts(cx, cy, fonts.small.getTextWidth(text), s);
    return (
      <Group>
        <Circle cx={disc.cx} cy={disc.cy} r={disc.r} color={t.resourceDisc} />
        {sphere.ring ? <Circle cx={disc.cx} cy={disc.cy} r={disc.r + 0.25 * s} color={sphere.ring} style="stroke" strokeWidth={1.5 * s} /> : null}
        <CanvasIcon name={sphere.glyph} x={glyph.x} y={glyph.y} size={glyph.size} color={t.onResource} />
        <RoundedRect x={pill.x} y={pill.y} width={pill.w} height={pill.h} r={pill.h / 2} color={t.resourceDisc} />
        <RoundedRect x={pill.x} y={pill.y} width={pill.w} height={pill.h} r={pill.h / 2} color={contrast ? t.onResource : withAlphaHex(t.onResource, 0.55)} style="stroke" strokeWidth={(contrast ? 1.25 : 0.75) * s} />
        <Text x={pill.x + (pill.w - fonts.small.getTextWidth(text)) / 2} y={pill.y + pill.h / 2 + 3.8 * s} text={text} font={fonts.small} color={t.onResource} />
      </Group>
    );
  }
  return (
    <Group>
      {image ? <Image image={image} x={cx - size / 2} y={cy - size / 2} width={size} height={size} fit="contain" /> : <Circle cx={cx} cy={cy} r={size / 2} color={fallback} />}
      <Outlined x={cx} y={cy + 4 * s} text={text} font={contrast ? fonts.badge : fonts.numbers} t={t} s={s} heavy={contrast} />
    </Group>
  );
}

/**
 * The effects on a card, stacked down its left edge under the top: each changed number as its icon and the number now with a triangle,
 * an accent pill when raised and a night pill with danger text when lowered; each "cannot" as its icon struck through; "+n" when
 * more do not fit. A committed character shows its willpower at the foot, a quest stage or location its progress. `rect` is
 * upright on screen, so an exhausted card's numbers read the right way.
 */
export function Badges({
  slot,
  rect,
  effects,
  willpower,
  commitStat,
  questPoints,
  stripCount,
  stripRight,
  stripPlan,
  stop,
  covered,
  owner,
  stageLoses,
  titleRows = 1,
  foot = null,
  fonts,
  images,
  t,
  s,
  contrast = false,
}: {
  slot: CardSlot;
  rect: Rect;
  effects: CardEffects;
  willpower: number | null;
  commitStat: "willpower" | "attack" | "defense";
  questPoints: number | null;
  // The count of the cards under this card when its pill stands in the strip's row (countInStrip), and the left edge of the progress token at the strip's right end: the strip's text keeps left of both.
  stripCount?: string | null;
  stripRight?: number | null;
  // The strip of a location that is also an enemy, set inside its card (also-mark.ts); null on any other card, whose text stripCenterX places.
  stripPlan?: { label: string; x: number; k: number } | null;
  // How far below the rect's top the highest pill at the foot stands (footStop in badge-room.ts); the rows stop above it.
  stop: number | null;
  // The column of an upright card in a stacked area's covered band (coveredBand in badge-room.ts): under the title and right of its resource token, so its name shows.
  covered: CoveredBand | null;
  // Whose stage this is ("P2") once stages are separate between players: told on the progress strip.
  owner?: string | null;
  // Filling the stage loses the game (143075:B:3): the strip's numbers are threat red, with the word.
  stageLoses?: boolean;
  // How many lines the card's placeholder name takes (2 pushes the effect column down by a line, badge-room.ts).
  titleRows?: number;
  // The held or counted pill at the foot (footChipPlan): an effect with no row stands beside it, not in the title band.
  foot?: FootBox | null;
  fonts: Fonts;
  images: TokenImages;
  t: TableTokens;
  s: number;
  // Strong outlines (table-settings.ts): each pill gets a bone edge, so it reads on any picture.
  contrast?: boolean;
}) {
  const { x, y, w, h } = rect;
  const pill = BADGE_H * s;
  const measure = (words: string) => fonts.badge.getTextWidth(words);
  const strip = 15 * s;
  const label = questPoints != null ? (stripText(slot, questPoints, owner, stageLoses ?? false) ?? "") : "";
  // The strip's text stops left of the progress token and of the count standing in the strip's row.
  const stripLimit = stripCount != null ? Math.min(stripCountBox(rect, fonts.badge.getTextWidth(stripCount), s, stripRight ?? null).x, stripRight ?? Number.POSITIVE_INFINITY) : slot.progress > 0 && !progressInStripOf(slot.progress, questPoints) ? x + w - TOKEN * s : null;
  // Rows that fit between the title band (or the top edge of a short card) and the resource token and the foot pills (badgeLayout).
  const pills = effects.stats.length + effects.flags.length;
  const { top: first, rows: room, footed } = badgeLayout(h, s, pill, { stop, covered, titleRows, pills, foot });
  // The part of the card the pills may use: right of the token and left of the next card in the row on a covered card, else the whole card.
  const shift = covered?.left ?? 0;
  const avail = covered ? covered.width - shift : w;
  const px = x + shift;
  const items = [...effects.stats.map((badge) => ({ kind: "stat" as const, badge })), ...effects.flags.map((flag) => ({ kind: "flag" as const, flag }))];
  const split = badgeShown(items.length, room);
  // A single row with more than one effect on the card: keep the Attack chip (or the first) with "N more" beside it when the card is wide enough, never "N more" alone.
  const keep = room === 1 && items.length > 1 ? lonePick(effects.stats) : -1;
  const keptItem = keep >= 0 ? items[keep] : undefined;
  const keptWidth = keptItem?.kind === "stat" ? chipWidth(keptItem.badge, measure, s) : 0;
  const fullMore = fonts.badge.getTextWidth(moreText(items.length - 1)) + 12 * s;
  // The words "N more" when they fit beside the chip; on a narrower card the bare count in a round pill ("3": a count with no sign, never read as a change).
  const countOnly = fonts.badge.getTextWidth(String(items.length - 1)) + 10 * s;
  // On a card too narrow for even that, the count is a small round pill over the chip's right end (loneRow).
  const row = loneRow(keptWidth, countOnly, fullMore, s, avail);
  const overlap = row.mode === "overlap";
  const lone = row.mode != null;
  const compact = row.compact;
  // A covered card's lone pill that does not fit its visible width gives way to the round count.
  const only = items[0];
  const crowded = covered != null && room === 1 && items.length === 1 && only != null && !pillFits(itemWidth(only, fonts, s), s, avail);
  const hidden = crowded ? 1 : lone ? items.length - 1 : split.hidden;
  // When some pills are left out, the Attack chip (the first when there is none) leads, so it is the one that stays.
  const lead = split.hidden > 0 ? lonePick(effects.stats) : 0;
  const ordered = lead > 0 ? [...items.slice(lead, lead + 1), ...items.slice(0, lead), ...items.slice(lead + 1)] : items;
  // No row fits and a pill stands at the foot: the one effect stands beside that pill, or the count of the effects over its corner (footChipPlan), never in the title band.
  const place = footed === true && foot != null && items.length > 0 && items[0] != null ? footChipPlan(foot, w, s, itemWidth(items[0], fonts, s), fonts.badge.getTextWidth(String(items.length)) + 10 * s, pill, items.length) : null;
  const shown = place ? (place.mode === "chip" ? items.slice(0, 1) : []) : crowded ? [] : lone && keptItem ? [keptItem] : ordered.slice(0, split.shown);
  const rows: ReactElement[] = shown.map((item, index) => {
    const cx = place?.mode === "chip" ? x + place.left : px + 2 * s;
    const top = place?.mode === "chip" ? y + place.top : y + first + index * (pill + 2 * s);
    if (item.kind === "flag" && item.flag.flag === "mustCommit") {
      const width = 15 * s + fonts.badge.getTextWidth(MUST_COMMIT_WORD) + 5 * s;
      return (
        <Group key="fmustCommit">
          <RoundedRect x={cx} y={top} width={width} height={pill} r={pill / 2} color={t.accent} />
          {contrast ? <RoundedRect x={cx} y={top} width={width} height={pill} r={pill / 2} color={t.night} style="stroke" strokeWidth={1.5 * s} /> : null}
          <BadgeIcon name={item.flag.icon} x={cx + 3 * s} y={top + 2 * s} size={11 * s} color={t.onAccent} images={images} />
          <Text x={cx + 16 * s} y={top + 11.5 * s} text={MUST_COMMIT_WORD} font={fonts.badge} color={t.onAccent} />
        </Group>
      );
    }
    if (item.kind === "flag" && item.flag.kind === "note") {
      // A fact that bars nothing: the icon in bone on a night pill, not struck through.
      return (
        <Group key={`f${item.flag.flag}`}>
          <RoundedRect x={cx} y={top} width={pill + 4 * s} height={pill} r={pill / 2} color={t.night} />
          <BadgeIcon name={item.flag.icon} x={cx + 3 * s} y={top + 2 * s} size={11 * s} color={t.bone} images={images} />
        </Group>
      );
    }
    if (item.kind === "flag") {
      return (
        <Group key={`f${item.flag.flag}`}>
          <RoundedRect x={cx} y={top} width={pill + 4 * s} height={pill} r={pill / 2} color={t.night} />
          <BadgeIcon name={item.flag.icon} x={cx + 3 * s} y={top + 2 * s} size={11 * s} color={t.danger} images={images} />
          <Line p1={vec(cx + 2 * s, top + 2 * s)} p2={vec(cx + pill, top + pill - 2 * s)} color={t.danger} strokeWidth={1.5 * s} />
        </Group>
      );
    }
    const { badge } = item;
    const up = badge.delta > 0;
    const width = chipWidth(badge, measure, s);
    return (
      <Group key={`s${badge.stat}`}>
        <RoundedRect x={cx} y={top} width={width} height={pill} r={pill / 2} color={up ? t.accent : t.night} />
        {up ? null : <RoundedRect x={cx} y={top} width={width} height={pill} r={pill / 2} color={t.danger} style="stroke" strokeWidth={1 * s} />}
        {contrast ? <RoundedRect x={cx} y={top} width={width} height={pill} r={pill / 2} color={up ? t.night : t.bone} style="stroke" strokeWidth={1.5 * s} /> : null}
        {/* An effect that ends with the phase, the round or the attack: a dashed edge says it will go (the preview says when). */}
        {badge.lasting ? (
          <RoundedRect x={cx - 1 * s} y={top - 1 * s} width={width + 2 * s} height={pill + 2 * s} r={pill / 2 + 1 * s} color={up ? t.bone : t.danger} style="stroke" strokeWidth={1 * s}>
            <DashPathEffect intervals={[2 * s, 2 * s]} />
          </RoundedRect>
        ) : null}
        <BadgeIcon name={badge.icon} x={cx + 3 * s} y={top + 2 * s} size={11 * s} color={up ? t.onAccent : t.danger} images={images} />
        <Text x={cx + 16 * s} y={top + 11.5 * s} text={chipText(badge)} font={fonts.badge} color={up ? t.onAccent : t.danger} />
        <Path path={tickPath(cx + width - (TICK + 4) * s, top + pill / 2, up, s)} color={up ? t.onAccent : t.danger} />
      </Group>
    );
  });
  if (place?.mode === "count") {
    const count = String(items.length);
    const width = fonts.badge.getTextWidth(count) + 10 * s;
    rows.push(
      <Group key="footcount">
        <RoundedRect x={x + place.left} y={y + place.top} width={width} height={pill} r={pill / 2} color={t.night} />
        <Text x={x + place.left + 5 * s} y={y + place.top + 11.5 * s} text={count} font={fonts.badge} color={t.bone} />
      </Group>,
    );
  }
  if (hidden > 0) {
    // Beside the kept chip on its row, else on the next row down.
    const top = lone ? y + first : y + first + shown.length * (pill + 2 * s);
    const left = overlap ? px + keptWidth - 4 * s : lone ? px + 4 * s + keptWidth : px + 2 * s;
    // Words "N more" only where they fit the room: a covered card's row ends at the next card, so it falls back to the bare count.
    const words = !compact && !(covered != null && !pillFits(fonts.badge.getTextWidth(moreText(hidden)) + 12 * s, s, avail));
    const more = words ? moreText(hidden) : String(hidden);
    const width = fonts.badge.getTextWidth(more) + (words ? 12 * s : 10 * s);
    const edge = covered ? Math.max(px, Math.min(left, x + covered.width - width - 1 * s)) : left;
    rows.push(
      <Group key="more">
        <RoundedRect x={edge} y={top} width={width} height={pill} r={pill / 2} color={t.night} />
        <Text x={edge + (words ? 6 : 5) * s} y={top + 11.5 * s} text={more} font={fonts.badge} color={t.bone} />
      </Group>,
    );
  }
  // The Willpower pill stands clear of the resource token on a card too narrow to center it beside the token, in the part of a covered card the next card leaves.
  const will = footPillSpan(covered?.width ?? w, 32 * s, slot.resources, s);
  return (
    <Group>
      {rows}
      {willpower != null ? (
        <Group>
          <RoundedRect x={x + will.left} y={y + h - pill - 3 * s} width={will.width} height={pill} r={pill / 2} color={t.accent} />
          <CanvasIcon name={commitStat} x={x + will.left + 3 * s} y={y + h - pill - 1 * s} size={11 * s} color={t.onAccent} />
          <Text x={x + will.left + 17 * s} y={y + h - 6.5 * s} text={String(willpower)} font={fonts.badge} color={t.onAccent} />
        </Group>
      ) : null}
      {questPoints != null ? (
        <Group>
          <RoundedRect x={x} y={y + h - strip} width={w} height={strip} r={0} color={stripOf(t)} />
          {stripPlan ? (
            <Group transform={[{ translateX: stripPlan.x }, { translateY: y + h - 3 * s }, { scale: stripPlan.k }]}>
              <Outlined x={0} y={0} text={stripPlan.label} font={fonts.numbers} t={t} s={s} />
            </Group>
          ) : (
            <Outlined x={stripCenterX(x, w, fonts.numbers.getTextWidth(label) / 2, stripLimit, slot.resources > 0, TOKEN, s)} y={y + h - 3 * s} text={label} font={fonts.numbers} t={t} s={s} {...(stageLoses ? { color: t.threat } : {})} />
          )}
        </Group>
      ) : null}
    </Group>
  );
}

// The width of an effect pill `Badges` draws: a stat is `chipWidth`, a flag the pill and 4 pt (the must-commit pill is a stat's width).
function itemWidth(item: { kind: "stat"; badge: CardEffects["stats"][number] } | { kind: "flag"; flag: CardEffects["flags"][number] }, fonts: Fonts, s: number): number {
  if (item.kind === "stat") return chipWidth(item.badge, (words) => fonts.badge.getTextWidth(words), s);
  return item.flag.flag === "mustCommit" ? 15 * s + fonts.badge.getTextWidth(MUST_COMMIT_WORD) + 5 * s : BADGE_H * s + 4 * s;
}
