// One avatar as the table canvas draws it (docs/design-system-table.md, Avatars), from back to front: the gold glow, the portrait clipped to the
// frame's opening, the frame in the theme's tint, the marks of the open moment, the badges and the stat strip. The layout gives the frame's box; every part
// is placed from it (avatar-geometry.ts). Exhausted and unconscious pieces do not turn: the portrait goes grey and dim (upside down when unconscious), the
// frame loses most of its colour and the marks fade a step. Memoized on its props (avatar-same.ts): a render of the canvas draws again only the avatars that changed.
import { BlendColor, ColorMatrix, Circle, Group, Image, Path, RadialGradient, Rect as SkRect, Text, vec, type SkImage } from "@shopify/react-native-skia";
import { memo } from "react";

import { AVATAR_FRAMES } from "../../../ui/art/avatar-frames.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { Rect } from "../../layout/layout.ts";
import { fit, wrapName } from "../wrap.ts";
import { PICTURE_SAMPLING, type BackImages, type TokenImages } from "../pieces.native.tsx";
import { masterOf } from "./avatar-tint.ts";
import type { AvatarImages } from "./avatar-tints.native.ts";
import { artBoxOf, FRAME_FADED, FRAME_SPAN, glowOf, lookOf, markScale, marksOpacity, openingOf, PORTRAIT_FADED, portraitPlacement, stripCentre, type AvatarLook, type StripSize } from "./avatar-geometry.ts";
import { NAME_FOOT, NAME_LINE, type AvatarFonts } from "./avatar-fonts.native.ts";
import { openingPath } from "./avatar-opening.native.ts";
import { Marks, Strip } from "./avatar-marks.native.tsx";
import { sameAvatar } from "./avatar-same.ts";
import type { PickShare } from "./avatar-foot.ts";
import { PickRing } from "../card-marks.native.tsx";

export type AvatarPieceProps = {
  /** The frame's box, from the layout: the aspect of the master (`frameAspect`) of `stats.master`'s kind. */
  box: Rect;
  stats: AvatarStats;
  /** The card's picture decoded at `avatarPictureBox`, or null while it loads or when the card has none (then its name is drawn). */
  image: SkImage | null;
  name: string;
  /** The theme's tinted frames (`useAvatarImages`); the canvas draws no avatar until it has them. */
  frames: AvatarImages;
  /** The strip's size, chosen for a whole row by the layout; a hero is always full. */
  strip: StripSize;
  /** The open moment asks about the card (`isTappable`), has picked it `picked` times, or asks about others and veils this one. */
  tappable: boolean;
  picked: number;
  /** What a pick gives the card: resources paid from it or archery damage put on it, drawn as "-1" or "+1" on the portrait as on a card (`PickRing`). */
  share: PickShare;
  dimmed: boolean;
  /** The banner's line names this card. */
  beat: boolean;
  /** The ids of its attachments the open moment asks about, comma-joined: their diamonds glow. */
  asked: string;
  /** The look of a fade's start: how the avatar is drawn, in place of what its stats say (avatar-layer.native.tsx, Before); null draws the look the stats give. */
  was: AvatarLook | null;
  /** A neighbour stands over the avatar (an overlapped row): its strip, badges and marks are not drawn. */
  bare: boolean;
  fonts: AvatarFonts;
  tokens: TokenImages;
  backs: BackImages;
  t: TableTokens;
  s: number;
};

// A gold disc behind the frame, wider than the mist so that the two do not read as one: opaque to a little over half its radius, then fading out.
// How far above the portrait's centre the pick disc stands, as a share of the portrait's height.
const PICK_DISC_LIFT = 0.14;

function GlowDisc({ box, art, t, s }: { box: Rect; art: Rect; t: TableTokens; s: number }) {
  const g = glowOf(box, art, s);
  return (
    <Group transform={[{ translateX: g.cx }, { translateY: g.cy }, { scaleY: g.ry / g.rx }]}>
      <Circle cx={0} cy={0} r={g.rx}>
        <RadialGradient c={vec(0, 0)} r={g.rx} colors={[t.avatarGlow, t.avatarGlow, withAlphaHex(t.avatarGlow, 0.6), withAlphaHex(t.avatarGlow, 0)]} positions={[0, 0.55, 0.75, 1]} />
      </Circle>
    </Group>
  );
}

// A card with no picture: its name on raised night, as a card draws it.
function NameInOpening({ art, name, fonts, t }: { art: Rect; name: string; fonts: AvatarFonts; t: TableTokens }) {
  const width = art.w * 0.9;
  const lines = wrapName(name, width, (text) => fonts.name.getTextWidth(text), 3).map((line) => fit(line, width, (text) => fonts.name.getTextWidth(text), true));
  const step = fonts.name.getSize() * NAME_LINE;
  const top = art.y + art.h / 2 - ((lines.length - 1) * step) / 2;
  return (
    <Group>
      <SkRect x={art.x} y={art.y} width={art.w} height={art.h} color={t.raised} />
      {lines.map((line, i) => (
        <Text key={i} x={art.x + art.w / 2 - fonts.name.getTextWidth(line) / 2} y={top + i * step + fonts.name.getSize() * NAME_FOOT} text={line} font={fonts.name} color={t.bone} />
      ))}
    </Group>
  );
}

function Piece(p: AvatarPieceProps) {
  const { box, stats, image, frames, t, s } = p;
  const kind = masterOf(stats.master);
  const shape = AVATAR_FRAMES[kind].opening.shape;
  const opening = openingOf(kind, box);
  const art = artBoxOf(kind, box);
  const look = p.was ?? lookOf(stats);
  const faded = look !== "ready";
  const asked = new Set(p.asked === "" ? [] : p.asked.split(","));
  const glows = p.tappable || p.picked > 0;
  const clip = openingPath(shape, art.w, art.h);
  const edge = openingPath(shape, opening.w, opening.h);
  const portrait = stats.portrait;
  const placed = image && portrait ? portraitPlacement(art, { width: image.width(), height: image.height() }, portrait.region, portrait.focus) : null;
  const centre = { x: art.x + art.w / 2, y: art.y + art.h / 2 };
  // The marks are laid out in a box shrunk about the frame's centre by how much they grow (`markScale`), and drawn scaled back up: their sizes stay in the strip's own points.
  const grow = markScale(box.w / FRAME_SPAN[kind], s) / s;
  const mid = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const small: Rect = { x: mid.x + (box.x - mid.x) / grow, y: mid.y + (box.y - mid.y) / grow, w: box.w / grow, h: box.h / grow };
  const markGrow = [{ translateX: mid.x }, { translateY: mid.y }, { scale: grow }, { translateX: -mid.x }, { translateY: -mid.y }];
  const markArt = artBoxOf(kind, small);
  // The pick disc stands a little above the portrait's centre, clear of the resource badge, which grows toward the centre while a payment counts down.
  const discAt: Rect = { ...markArt, y: markArt.y - PICK_DISC_LIFT * markArt.h };
  const strip = stripCentre(kind, small);
  const veil = withAlphaHex(t.night, 0.45);
  const frame = frames[stats.master];
  return (
    <Group>
      {glows ? <GlowDisc box={box} art={art} t={t} s={s} /> : null}
      <Group transform={[{ translateX: art.x }, { translateY: art.y }]}>
        <Group clip={clip}>
          <Group transform={[{ translateX: -art.x }, { translateY: -art.y }]}>
            {placed && image ? (
              <Group transform={look === "unconscious" ? [{ translateX: centre.x }, { translateY: centre.y }, { rotate: Math.PI }, { translateX: -centre.x }, { translateY: -centre.y }] : []}>
                <Image image={image} x={placed.x} y={placed.y} width={placed.w} height={placed.h} fit="fill" sampling={PICTURE_SAMPLING}>
                  {faded ? <ColorMatrix matrix={PORTRAIT_FADED} /> : null}
                </Image>
              </Group>
            ) : (
              <NameInOpening art={art} name={p.name} fonts={p.fonts} t={t} />
            )}
          </Group>
        </Group>
      </Group>
      <Image image={frame} x={box.x} y={box.y} width={box.w} height={box.h} fit="fill" sampling={PICTURE_SAMPLING}>
        {faded ? <ColorMatrix matrix={FRAME_FADED} /> : null}
      </Image>
      <Group transform={[{ translateX: opening.x }, { translateY: opening.y }]}>
        {glows ? (
          // A solid amber ring 2 pt wide inside the opening, on a thin dark line, so it shows on any portrait, in any theme and without colour (the clip keeps the inner half of a stroke twice as wide).
          <Group clip={edge}>
            <Path path={edge} color={withAlphaHex(t.night, 0.6)} style="stroke" strokeWidth={5.5 * s} />
            <Path path={edge} color={t.avatarGlow} style="stroke" strokeWidth={4 * s} />
          </Group>
        ) : null}
        {p.picked > 0 ? <Path path={edge} color={t.accent} style="stroke" strokeWidth={2.5 * s} /> : null}
        {p.beat ? <Path path={edge} color={t.bone} style="stroke" strokeWidth={2 * s} /> : null}
      </Group>
      {p.dimmed ? (
        <Group>
          <Image image={frame} x={box.x} y={box.y} width={box.w} height={box.h} fit="fill" sampling={PICTURE_SAMPLING}>
            <BlendColor color={veil} mode="srcIn" />
          </Image>
          <Group transform={[{ translateX: art.x }, { translateY: art.y }]}>
            <Path path={clip} color={veil} />
          </Group>
        </Group>
      ) : null}
      {/* The share a pick gives the card, drawn under the marks so the badges stay whole, and on a covered avatar too: an overlapped ally can be picked for archery damage. */}
      <Group transform={markGrow}>
        <PickRing rect={discAt} picked={p.picked} share={p.share} dimmed={p.dimmed} fonts={p.fonts} t={t} s={s} />
      </Group>
      {p.bare ? null : (
        <Group opacity={marksOpacity(faded, p.dimmed)}>
          <Group transform={markGrow}>
            <Marks stats={stats} art={markArt} shape={shape} strip={{ size: p.strip, at: strip }} asked={asked} picked={p.picked} share={p.share} fonts={p.fonts} tokens={p.tokens} backs={p.backs} t={t} s={s} />
            <Strip stats={stats} size={p.strip} cx={strip.x} cy={strip.y} fonts={p.fonts} tokens={p.tokens} t={t} s={s} />
          </Group>
        </Group>
      )}
    </Group>
  );
}

/** One avatar; drawn again only when one of its props changes. The caller gives it a key (`avatar:<card id>`). */
export const AvatarPiece = memo(Piece, sameAvatar);
