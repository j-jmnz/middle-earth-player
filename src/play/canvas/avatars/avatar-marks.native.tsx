// The marks an avatar wears over its frame (docs/plans/avatar-table-view.md, The piece): the stat strip, the badges, the sphere mark and the
// attachment diamonds. Each is a pill of the strip's ground with the game's own icons: vector glyphs drawn as Skia paths (parsed once, `glyphOf`) and
// the token pictures as images. Positions come from avatar-geometry.ts; nothing here reads the game.
import { Group, Image, Path, RoundedRect, Text } from "@shopify/react-native-skia";

import { ICONS } from "../../../ui/icons/generated.ts";
import { SPHERE_TINT, sphereIcon, type IconName } from "../../../ui/icon-map.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";
import type { AvatarStat, AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { Rect } from "../../layout/layout.ts";
import { glyphOf, type TokenImages } from "../pieces.native.tsx";
import { BADGE, STRIP, badgeSpots, badgeWidth, diamondCentre, diamondsShown, stripPlan, type StripSize } from "./avatar-geometry.ts";
import type { AvatarFonts } from "./avatar-fonts.native.ts";

type Look = { t: TableTokens; s: number };

// The strip's ground: night on the dark themes, the raised paper on Light, a hair under opaque, with a faint edge.
const groundOf = (t: TableTokens): string => withAlphaHex(t.depth === "light" ? t.raised : t.night, 0.94);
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

/** The ink of a number the effects changed: the good colour when it rose, the danger colour when it fell. */
export function statInk(stat: AvatarStat, commitAccent: boolean, t: TableTokens): string {
  if (stat.current > stat.printed) return t.ok;
  if (stat.current < stat.printed) return t.danger;
  return commitAccent ? t.accent : t.bone;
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
        return (
          <Group key={stat.stat}>
            {name ? <Glyph name={name} x={left + cell.icon} y={iconY} size={iconSize} color={withAlphaHex(t.bone, 0.72)} /> : null}
            {name === null && tokens.questPoints ? <Image image={tokens.questPoints} x={left + cell.icon} y={iconY} width={iconSize} height={iconSize} fit="contain" /> : null}
            <Text x={left + cell.text} y={baseline(cy, font.getSize())} text={texts[i] ?? ""} font={font} color={statInk(stat, accent, t)} />
          </Group>
        );
      })}
    </Group>
  );
}

/** A pill with an icon (a glyph, or a token picture) and a number, its left edge at x and its top at y. */
function Badge({ x, y, text, glyph, picture, glyphColor, fill, ink, fonts, t, s }: { x: number; y: number; text: string; glyph?: IconName; picture?: TokenImages[keyof TokenImages]; glyphColor?: string; fill?: string; ink?: string; fonts: AvatarFonts; t: TableTokens; s: number }) {
  const iconSize = (picture ? BADGE.token : BADGE.icon) * s;
  const w = badgeWidth(iconSize / s, fonts.badge.getTextWidth(text), s);
  const h = BADGE.height * s;
  const iconX = x + BADGE.padLeft * s;
  const mid = y + h / 2;
  return (
    <Group>
      <Pill x={x} y={y} w={w} h={h} t={t} s={s} {...(fill ? { color: fill } : {})} />
      {glyph ? <Glyph name={glyph} x={iconX} y={mid - iconSize / 2} size={iconSize} color={glyphColor ?? t.bone} /> : null}
      {picture ? <Image image={picture} x={iconX} y={mid - iconSize / 2} width={iconSize} height={iconSize} fit="contain" /> : null}
      <Text x={iconX + iconSize + BADGE.inner * s} y={baseline(mid, fonts.badge.getSize())} text={text} font={fonts.badge} color={ink ?? t.bone} />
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

/** One attachment: a square turned 45 degrees on the lower right arc, the attachment icon in its sphere's colour (danger when it is an encounter card). */
function Diamond({ cx, cy, colour, t, s }: { cx: number; cy: number; colour: string; t: TableTokens; s: number }) {
  const side = 12 * 0.86 * s;
  const icon = 8 * 0.86 * s;
  return (
    <Group>
      <Group transform={[{ translateX: cx }, { translateY: cy }, { rotate: Math.PI / 4 }]}>
        <RoundedRect x={-side / 2} y={-side / 2} width={side} height={side} r={3 * 0.86 * s} color={groundOf(t)} />
        <RoundedRect x={-side / 2} y={-side / 2} width={side} height={side} r={3 * 0.86 * s} color={edgeOf(t)} style="stroke" strokeWidth={0.5 * s} />
      </Group>
      <Glyph name="attachment" x={cx - icon / 2} y={cy - icon / 2} size={icon} color={colour} />
    </Group>
  );
}

/**
 * Everything over the frame but the strip: the sphere mark, the hit points, the resource, progress and engagement badges and the attachment
 * diamonds. `art` is the portrait box.
 */
export function Marks({ stats, art, fonts, tokens, t, s }: { stats: AvatarStats; art: Rect; fonts: AvatarFonts; tokens: TokenImages; t: TableTokens; s: number } & Look) {
  const spot = badgeSpots(art, s);
  const hp = stats.hitPoints;
  const hurt = hp !== null && hp.damage > 0;
  const { shown, more } = diamondsShown(stats.attachments.length);
  const foot = stats.resources !== null ? { text: String(stats.resources), picture: tokens.resource } : stats.engagementCost ? { text: String(stats.engagementCost.current), picture: tokens.engagementCost } : stats.progress !== null ? { text: String(stats.progress), picture: tokens.progress } : null;
  const moreAt = diamondCentre(art, shown, s);
  return (
    <Group>
      {stats.sphere ? <SphereMark x={spot.sphere.x} y={spot.sphere.y} sphere={stats.sphere} t={t} s={s} /> : null}
      {hp ? <Badge x={spot.hitPoints.x} y={spot.hitPoints.y} text={String(hp.left)} glyph="hitPoints" glyphColor={hurt ? t.onThreatPill : t.threat} {...(hurt ? { fill: t.threat, ink: t.onThreatPill } : {})} fonts={fonts} t={t} s={s} /> : null}
      {foot && foot.picture ? <Badge x={spot.foot.x} y={spot.foot.y} text={foot.text} picture={foot.picture} fonts={fonts} t={t} s={s} /> : null}
      {stats.attachments.slice(0, shown).map((held, i) => {
        const at = diamondCentre(art, i, s);
        return <Diamond key={held.id} cx={at.x} cy={at.y} colour={held.encounter ? t.danger : sphereColour(held.sphere, t)} t={t} s={s} />;
      })}
      {more > 0 ? <Text x={moreAt.x - 4 * s} y={baseline(moreAt.y, fonts.badge.getSize())} text={`+${more}`} font={fonts.badge} color={t.bone} /> : null}
    </Group>
  );
}
