// The row of an avatar's attachments over their host (layout/avatar-fan.ts), drawn over the table: a ground pill behind the discs, each disc the attachment's art in a ring of
// its sphere's colour (danger for an encounter card), gold when the open moment asks about it, accent when it is picked, a card back when it is face down.
import { Circle, Group, Image, RoundedRect, Text } from "@shopify/react-native-skia";
import type { SkImage } from "@shopify/react-native-skia";

import { withAlphaHex } from "../../../ui/tokens.ts";
import type { CardSlot } from "../../layout/layout.ts";
import { isTappable, pickedCount, type PieceContext } from "../table-piece.ts";
import { PICTURE_SAMPLING, type BackImages } from "../pieces.native.tsx";
import { fit, wrapName } from "../wrap.ts";
import { DISC_FOCUS, DISC_REGION, portraitPlacement } from "./avatar-geometry.ts";
import { NAME_FOOT, NAME_LINE, type AvatarFonts } from "./avatar-fonts.native.ts";
import { sphereColour } from "./avatar-marks.native.tsx";

type Held = { encounter: boolean; sphere: string | null };

function Disc({ slot, held, image, name, backs, fonts, ctx }: { slot: CardSlot; held: Held; image: SkImage | null; name: string; backs: BackImages; fonts: AvatarFonts; ctx: PieceContext }) {
  const { t, s } = ctx;
  const r = slot.w / 2;
  const cx = slot.x + r;
  const cy = slot.y + r;
  const asked = isTappable(slot, ctx);
  const picked = pickedCount(slot, ctx) > 0;
  const ring = picked ? t.accent : asked ? t.flash : held.encounter ? t.danger : sphereColour(held.sphere, t);
  const placed = image && !slot.faceDown ? portraitPlacement({ x: slot.x, y: slot.y, w: slot.w, h: slot.h }, { width: image.width(), height: image.height() }, DISC_REGION, DISC_FOCUS) : null;
  const lines = !placed && !slot.faceDown ? wrapName(name, slot.w * 0.86, (text) => fonts.name.getTextWidth(text), 3).map((line) => fit(line, slot.w * 0.86, (text) => fonts.name.getTextWidth(text), true)) : [];
  return (
    <Group>
      {asked || picked ? <Circle cx={cx} cy={cy} r={r + 5 * s} color={withAlphaHex(t.avatarGlow, 0.55)} /> : null}
      <Circle cx={cx} cy={cy} r={r} color={t.raised} />
      <Group clip={{ rect: { x: slot.x, y: slot.y, width: slot.w, height: slot.h }, rx: r, ry: r }}>
        {slot.faceDown && backs.encounter ? <Image image={backs.encounter} x={slot.x} y={slot.y} width={slot.w} height={slot.h} fit="cover" sampling={PICTURE_SAMPLING} /> : null}
        {placed && image ? <Image image={image} x={placed.x} y={placed.y} width={placed.w} height={placed.h} fit="fill" sampling={PICTURE_SAMPLING} /> : null}
        {lines.map((line, i) => (
          <Text key={i} x={cx - fonts.name.getTextWidth(line) / 2} y={cy + (i - (lines.length - 1) / 2) * fonts.name.getSize() * NAME_LINE + fonts.name.getSize() * NAME_FOOT} text={line} font={fonts.name} color={t.bone} />
        ))}
      </Group>
      <Circle cx={cx} cy={cy} r={r} color={ring} style="stroke" strokeWidth={(asked || picked ? 2.5 : 1.5) * s} />
    </Group>
  );
}

/** The row: `slots` are the discs (layout/avatar-fan.ts), `held` what each one's ring needs, by card id. */
export function FanLayer({ slots, held, ctx, backs, fonts, nameOf }: { slots: readonly CardSlot[]; held: (id: string) => Held; ctx: PieceContext; backs: BackImages; fonts: AvatarFonts; nameOf: (key: string) => string }) {
  if (slots.length === 0) return null;
  const { t, s } = ctx;
  const left = Math.min(...slots.map((slot) => slot.x)) - 5 * s;
  const top = Math.min(...slots.map((slot) => slot.y)) - 5 * s;
  const right = Math.max(...slots.map((slot) => slot.x + slot.w)) + 5 * s;
  const bottom = Math.max(...slots.map((slot) => slot.y + slot.h)) + 5 * s;
  return (
    <Group>
      <RoundedRect x={left} y={top} width={right - left} height={bottom - top} r={10 * s} color={withAlphaHex(t.night, 0.92)} />
      <RoundedRect x={left} y={top} width={right - left} height={bottom - top} r={10 * s} color={withAlphaHex(t.bone, 0.2)} style="stroke" strokeWidth={0.75 * s} />
      {slots.map((slot) => {
        const key = slot.picture ?? slot.code;
        return <Disc key={slot.id} slot={slot} held={held(slot.id)} image={ctx.images.get(key) ?? null} name={nameOf(key)} backs={backs} fonts={fonts} ctx={ctx} />;
      })}
    </Group>
  );
}
