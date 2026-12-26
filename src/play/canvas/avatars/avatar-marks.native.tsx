// The marks an avatar wears over its frame (docs/design-system-table.md, Avatars): the stat strip, the badges, the sphere mark and the
// attachment diamonds. Each is a pill of the strip's ground with the game's own icons: vector glyphs drawn as Skia paths (parsed once, `glyphOf`) and
// the token pictures as images. Positions come from avatar-geometry.ts; nothing here reads the game.
import { Circle, Group, Image, Line, Path, RadialGradient, RoundedRect, Text, vec } from "@shopify/react-native-skia";

import { ICONS } from "../../../ui/icons/generated.ts";
import { SPHERE_TINT, sphereIcon, type IconName } from "../../../ui/icon-map.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";
import type { AvatarStat, AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { Rect } from "../../layout/layout.ts";
import { glyphOf, type BackImages, type TokenImages } from "../pieces.native.tsx";
import { BADGE, STRIP, badgeSpots, badgeWidth, diamondPlan, hitPointsRoom, shadowDisc, stripPlan, stripRoom, wordSpots, type StripSize } from "./avatar-geometry.ts";
import type { AvatarFonts } from "./avatar-fonts.native.ts";
import { footOf, type PickShare } from "./avatar-foot.ts";

type Look = { t: TableTokens; s: number };

// The strip's ground: night on the dark themes, the raised paper on Light, a hair under opaque, with a faint edge.
export const groundOf = (t: TableTokens): string => withAlphaHex(t.depth === "light" ? t.raised : t.night, 0.94);
const edgeOf = (t: TableTokens): string => withAlphaHex(t.bone, 0.15);

/** The colour of a sphere's mark: its token, or a neutral ink for neutral and for a sphere with none. */
export function sphereColour(sphere: string | null, t: TableTokens): string {
  const tint = sphere ? SPHERE_TINT[sphere] : undefined;
  return tint && tint !== "faint" ? t[tint] : t.muted;
}

// A vector icon centred in the box (x, y, size), one colour. The font's y-up units are flipped into the box.
function Glyph({ name, x, y, size, color }: { name: IconName; x: number; y: number; size: number; color: string }) {
  const icon = ICONS[name];
  if (icon.kind !== "vector") return null;
  const [vx, vy, vw, vh] = icon.viewBox;
  const scale = size / Math.max(vw, vh);
  const dx = x + (size - vw * scale) / 2 - vx * scale;
  const dy = y + (size - vh * scale) / 2 - vy * scale;
  return (
    <Group transform={[{ translateX: dx }, { translateY: dy }, { scaleX: scale }, { scaleY: -scale }]}>
      <Path path={glyphOf(name, icon.d)} color={color} />
    </Group>
  );
}

function Pill({ x, y, w, h, t, s, color }: { x: number; y: number; w: number; h: number; t: TableTokens; s: number; color?: string }) {
  return (
    <Group>
      <RoundedRect x={x} y={y} width={w} height={h} r={h / 2} color={color ?? groundOf(t)} />
      <RoundedRect x={x} y={y} width={w} height={h} r={h / 2} color={edgeOf(t)} style="stroke" strokeWidth={0.5 * s} />
    </Group>
  );
}

// The baseline that centres digits of `font` on a line at `mid`.
const baseline = (mid: number, size: number): number => mid + size * 0.35;

const STAT_ICON: Readonly<Record<AvatarStat["stat"], IconName | null>> = { willpower: "willpower", attack: "attack", defense: "defense", threat: "threat", questPoints: null };

/**
 * The ink of a number: the good colour when an effect raised it, the danger colour when it lowered it. The committed character's quest stat stands on a filled accent pill
 * (a shape, so it shows without colour and a boost does not hide it), where its ink is the pill's own and a small triangle says a change.
 */
export function statInk(stat: AvatarStat, onPill: boolean, t: TableTokens): string {
  if (onPill) return t.onAccent;
  if (stat.current > stat.printed) return t.ok;
  if (stat.current < stat.printed) return t.danger;
  return t.bone;
}

/** The stat strip, centred on (cx, cy): an icon and a number for each stat; the committed character's quest stat takes the accent. */
export function Strip({ stats, size, cx, cy, fonts, tokens, t, s }: { stats: AvatarStats; size: StripSize; cx: number; cy: number; fonts: AvatarFonts; tokens: TokenImages; t: TableTokens; s: number }) {
  if (stats.stats.length === 0) return null;
  const m = STRIP[size];
  const font = size === "full" ? fonts.strip : fonts.stripSmall;
  const texts = stats.stats.map((stat) => String(stat.current));
  const plan = stripPlan(size, texts.map((text) => font.getTextWidth(text)), s);
  const left = cx - plan.width / 2;
  const top = cy - plan.height / 2;
  return (
    <Group>
      <Pill x={left} y={top} w={plan.width} h={plan.height} t={t} s={s} />
      {stats.stats.map((stat, i) => {
        const cell = plan.cells[i];
        if (!cell) return null;
        const accent = stats.committed && stat.stat === stats.commitStat;
        const name = STAT_ICON[stat.stat];
        const iconSize = m.icon * s;
        const iconY = cy - iconSize / 2;
        const textWidth = font.getTextWidth(texts[i] ?? "");
        const changed = stat.current === stat.printed ? 0 : stat.current > stat.printed ? 1 : -1;
        const tick = 3 * s;
        const tickX = left + cell.text + textWidth + 1.5 * s;
        return (
          <Group key={stat.stat}>
            {accent ? <RoundedRect x={left + cell.icon - 2 * s} y={top + 1.5 * s} width={cell.text + textWidth - cell.icon + 4 * s} height={plan.height - 3 * s} r={(plan.height - 3 * s) / 2} color={t.accent} /> : null}
            {name ? <Glyph name={name} x={left + cell.icon} y={iconY} size={iconSize} color={accent ? withAlphaHex(t.onAccent, 0.8) : withAlphaHex(t.bone, 0.72)} /> : null}
            {accent && changed !== 0 ? <Path path={changed > 0 ? `M ${tickX} ${cy - 0.5 * s} L ${tickX + tick} ${cy - 0.5 * s} L ${tickX + tick / 2} ${cy - 0.5 * s - tick} Z` : `M ${tickX} ${cy + 0.5 * s} L ${tickX + tick} ${cy + 0.5 * s} L ${tickX + tick / 2} ${cy + 0.5 * s + tick} Z`} color={t.onAccent} /> : null}
            {name === null && tokens.questPoints ? <Image image={tokens.questPoints} x={left + cell.icon} y={iconY} width={iconSize} height={iconSize} fit="contain" /> : null}
            <Text x={left + cell.text} y={baseline(cy, font.getSize())} text={texts[i] ?? ""} font={font} color={statInk(stat, accent, t)} />
          </Group>
        );
      })}
    </Group>
  );
}

/**
 * A pill with an icon (a glyph, or a token picture) and a number, its left edge at x and its top at y. `was`: the number before a change the open
 * moment would make (a payment), drawn struck through before the new one.
 */
function Badge({ x, y, text, was, glyph, picture, glyphColor, fill, ink, fonts, t, s }: { x: number; y: number; text: string; was?: string | null; glyph?: IconName; picture?: TokenImages[keyof TokenImages]; glyphColor?: string; fill?: string; ink?: string; fonts: AvatarFonts; t: TableTokens; s: number }) {
  const iconSize = (picture ? BADGE.token : BADGE.icon) * s;
  const wasWidth = was ? fonts.badge.getTextWidth(was) + BADGE.inner * 2 * s : 0;
  const w = badgeWidth(iconSize / s, wasWidth + fonts.badge.getTextWidth(text), s);
  const h = BADGE.height * s;
  const iconX = x + BADGE.padLeft * s;
  const mid = y + h / 2;
  return (
    <Group>
      <Pill x={x} y={y} w={w} h={h} t={t} s={s} {...(fill ? { color: fill } : {})} />
      {glyph ? <Glyph name={glyph} x={iconX} y={mid - iconSize / 2} size={iconSize} color={glyphColor ?? t.bone} /> : null}
      {picture ? <Image image={picture} x={iconX} y={mid - iconSize / 2} width={iconSize} height={iconSize} fit="contain" /> : null}
      {was ? (
        <Group>
          <Text x={iconX + iconSize + BADGE.inner * s} y={baseline(mid, fonts.badge.getSize())} text={was} font={fonts.badge} color={withAlphaHex(ink ?? t.bone, 0.6)} />
          <Line p1={vec(iconX + iconSize + 0.5 * BADGE.inner * s, mid)} p2={vec(iconX + iconSize + 1.5 * BADGE.inner * s + fonts.badge.getTextWidth(was), mid)} color={ink ?? t.bone} strokeWidth={1 * s} />
        </Group>
      ) : null}
      <Text x={iconX + iconSize + BADGE.inner * s + wasWidth} y={baseline(mid, fonts.badge.getSize())} text={text} font={fonts.badge} color={ink ?? t.bone} />
    </Group>
  );
}

/** The sphere mark: a round pill with the sphere's icon in its colour. */
function SphereMark({ x, y, sphere, t, s }: { x: number; y: number; sphere: string; t: TableTokens; s: number }) {
  const name = sphereIcon(sphere);
  if (!name) return null;
  const d = BADGE.sphere * s;
  const icon = BADGE.sphereIcon * s;
  return (
    <Group>
      <Pill x={x} y={y} w={d} h={d} t={t} s={s} />
      <Glyph name={name} x={x + (d - icon) / 2} y={y + (d - icon) / 2} size={icon} color={sphereColour(sphere, t)} />
    </Group>
  );
}

/** One attachment: a square turned 45 degrees on the lower right arc, the attachment icon in its sphere's colour (danger when it is an encounter card). `glow`: the open moment asks about it. */
function Diamond({ cx, cy, colour, glow, t, s }: { cx: number; cy: number; colour: string; glow: boolean; t: TableTokens; s: number }) {
  const side = 12 * 0.86 * s;
  const icon = 8 * 0.86 * s;
  const reach = 13 * s;
  return (
    <Group>
      {glow ? (
        <Circle cx={cx} cy={cy} r={reach}>
          <RadialGradient c={vec(cx, cy)} r={reach} colors={[t.avatarGlow, t.avatarGlow, withAlphaHex(t.avatarGlow, 0)]} positions={[0, 0.5, 1]} />
        </Circle>
      ) : null}
      <Group transform={[{ translateX: cx }, { translateY: cy }, { rotate: Math.PI / 4 }]}>
        <RoundedRect x={-side / 2} y={-side / 2} width={side} height={side} r={3 * 0.86 * s} color={groundOf(t)} />
        <RoundedRect x={-side / 2} y={-side / 2} width={side} height={side} r={3 * 0.86 * s} color={glow ? t.flash : edgeOf(t)} style="stroke" strokeWidth={(glow ? 1.25 : 0.5) * s} />
      </Group>
      <Glyph name="attachment" x={cx - icon / 2} y={cy - icon / 2} size={icon} color={colour} />
    </Group>
  );
}

/** The disc of the face-down shadow cards dealt to an enemy: an encounter card's back with their count. */
function ShadowDisc({ at, count, backs, fonts, t, s }: { at: { x: number; y: number; r: number }; count: number; backs: BackImages; fonts: AvatarFonts; t: TableTokens; s: number }) {
  const text = String(count);
  return (
    <Group>
      <Circle cx={at.x} cy={at.y} r={at.r} color={t.night} />
      {backs.encounter ? (
        <Group clip={{ rect: { x: at.x - at.r, y: at.y - at.r, width: 2 * at.r, height: 2 * at.r }, rx: at.r, ry: at.r }}>
          <Image image={backs.encounter} x={at.x - at.r} y={at.y - at.r} width={2 * at.r} height={2 * at.r} fit="cover" />
          <Circle cx={at.x} cy={at.y} r={at.r} color={withAlphaHex(t.night, 0.5)} />
        </Group>
      ) : null}
      <Circle cx={at.x} cy={at.y} r={at.r} color={t.threat} style="stroke" strokeWidth={1 * s} />
      {/* A plain pill behind the digit, so the count reads on the card back's eye. */}
      <Pill x={at.x - Math.max(at.r * 0.62, fonts.badge.getTextWidth(text) / 2 + 2 * s)} y={at.y - 4.5 * s} w={2 * Math.max(at.r * 0.62, fonts.badge.getTextWidth(text) / 2 + 2 * s)} h={9 * s} t={t} s={s} />
      <Text x={at.x - fonts.badge.getTextWidth(text) / 2} y={baseline(at.y, fonts.badge.getSize())} text={text} font={fonts.badge} color={t.bone} />
    </Group>
  );
}

/**
 * Everything over the frame but the strip: the sphere mark, the hit points, the resource, progress and engagement badges, the attachment
 * diamonds and the shadow disc. `art` is the portrait box, `strip` the strip's size and centre, `asked` the attachments the open moment asks about, `picked` and `share` the
 * pick on the card: a hero picked to pay shows its pool counting down on an accent badge (avatar-foot.ts).
 */
export function Marks({ stats, art, shape, strip, asked, picked, share, fonts, tokens, backs, t, s }: { stats: AvatarStats; art: Rect; shape: "round" | "arch"; strip: { size: StripSize; at: { x: number; y: number } }; asked: ReadonlySet<string>; picked: number; share: PickShare; fonts: AvatarFonts; tokens: TokenImages; backs: BackImages } & Look) {
  const stripRect = stripRoom(strip.at, strip.size, stats.stats.map((stat) => (strip.size === "full" ? fonts.strip : fonts.stripSmall).getTextWidth(String(stat.current))), s);
  const spot = badgeSpots(art, s, shape, stripRect);
  const hp = stats.hitPoints;
  const hurt = hp !== null && hp.damage > 0;
  const footing = footOf(stats, picked, share);
  const foot = footing ? { ...footing, picture: tokens[footing.token] } : null;
  // A location that is also an enemy has no hit points: its progress against its quest points stands there, the engagement cost at the foot.
  const explored = stats.alsoLocation ? `${stats.progress ?? 0}/${stats.questPointsTotal ?? 0}` : null;
  // The word badges, a pill of words only.
  const words = stats.badges ?? [];
  const widths = words.map((text) => fonts.badge.getTextWidth(text) + (BADGE.padLeft + BADGE.padRight) * s);
  const wordRooms = wordSpots(art, widths, s, shape).map((one, index) => ({ ...one, w: widths[index] ?? 0, h: BADGE.height * s }));
  const plan = diamondPlan(art, stats.attachments.length, [hitPointsRoom(art, fonts.badge.getTextWidth(explored ?? String(hp?.left ?? 0)), s, shape), stripRect], s);
  return (
    <Group>
      {stats.sphere ? <SphereMark x={spot.sphere.x} y={spot.sphere.y} sphere={stats.sphere} t={t} s={s} /> : null}
      {hp ? <Badge x={spot.hitPoints.x} y={spot.hitPoints.y} text={String(hp.left)} glyph="hitPoints" glyphColor={hurt ? t.onThreatPill : t.threat} {...(hurt ? { fill: t.threat, ink: t.onThreatPill } : {})} fonts={fonts} t={t} s={s} /> : null}
      {explored != null ? <Badge x={spot.hitPoints.x} y={spot.hitPoints.y} text={explored} picture={tokens.progress} fonts={fonts} t={t} s={s} /> : null}
      {foot && foot.picture ? <Badge x={spot.foot.x} y={spot.foot.y} text={foot.text} was={foot.was} picture={foot.picture} {...(foot.was ? { fill: t.accent, ink: t.onAccent } : {})} fonts={fonts} t={t} s={s} /> : null}
      {stats.shadows > 0 ? <ShadowDisc at={shadowDisc(art, foot != null ? spot.foot : null, s, shape)} count={stats.shadows} backs={backs} fonts={fonts} t={t} s={s} /> : null}
      {wordRooms.map((room, index) => (
        <Group key={words[index]}>
          <Pill x={room.x} y={room.y} w={room.w} h={room.h} t={t} s={s} />
          <Text x={room.x + BADGE.padLeft * s} y={baseline(room.y + room.h / 2, fonts.badge.getSize())} text={words[index] ?? ""} font={fonts.badge} color={t.bone} />
        </Group>
      ))}
      {plan.spots.map((at, i) => {
        const held = stats.attachments[i];
        if (!held) return null;
        return <Diamond key={held.id} cx={at.x} cy={at.y} colour={held.encounter ? t.danger : sphereColour(held.sphere, t)} glow={asked.has(held.id)} t={t} s={s} />;
      })}
      {plan.more > 0 ? <Text x={plan.moreAt.x - 4 * s} y={baseline(plan.moreAt.y, fonts.badge.getSize())} text={`+${plan.more}`} font={fonts.badge} color={stats.attachments.slice(plan.spots.length).some((held) => asked.has(held.id)) ? t.avatarGlow : t.bone} /> : null}
    </Group>
  );
}
