// Every avatar of the table, drawn over the cards (docs/design-system-table.md, Avatars; docs/design-system-table.md, Canvas): the tinted frames and the fonts
// come from the table that loaded them, so the Cards look never mounts this and never loads a frame. Each avatar is moved by its card's motion as a card is, from and to its frame's box.
import type { SkImage } from "@shopify/react-native-skia";

import type { CardSlot } from "../../layout/layout.ts";
import { Moving } from "../../motion/card-motion.native.tsx";
import { AT_REST } from "../../motion/motion.ts";
import { Back } from "../pieces.native.tsx";
import { asCard } from "./avatar-ghost.ts";
import { isDimmed, isTappable, pickedCount, type PieceContext } from "../table-piece.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import { AvatarPiece } from "./avatar-piece.native.tsx";
import { lookAtTurn, lookOf } from "./avatar-geometry.ts";
import type { AvatarFonts } from "./avatar-fonts.native.ts";
import type { AvatarImages } from "./avatar-tints.native.ts";

/** What the Avatars look loads, once: the tinted frames and the fonts. They are held outside the canvas (table-canvas.native.tsx, AvatarTable): the canvas's own reconciler has no `useEffectEvent`, which the frame cache uses. */
export type AvatarAssets = { frames: AvatarImages; fonts: AvatarFonts };

// The ids of an avatar's attachments the open moment asks about, as a string that compares by value.
const askedOf = (numbers: AvatarStats, ctx: PieceContext): string => numbers.attachments.filter((held) => ctx.highlight.tappable.has(held.id) || ctx.targetIds.has(held.id)).map((held) => held.id).join(",");

/** `card`: the table's card size, for the back a revealed card shows as it turns (an avatar turns over as a card, then settles into its frame). */
export function AvatarLayer({ slots, ctx, stats, assets, card }: { slots: readonly CardSlot[]; ctx: PieceContext; stats: (id: string) => AvatarStats | null; assets: AvatarAssets | null; card: { w: number; h: number } }) {
  // The canvas draws no avatar until the frames are tinted: a card in the meantime is not drawn (a frame takes a moment to load, once).
  if (!assets) return null;
  const { frames, fonts } = assets;
  return slots.map((slot) => {
    const numbers = stats(slot.id);
    if (!numbers) return null;
    const key = slot.picture ?? slot.code;
    const image: SkImage | null = ctx.images.get(key) ?? null;
    const motion = ctx.motions.get(slot.id) ?? AT_REST;
    const asked = askedOf(numbers, ctx);
    const props = {
      box: slot,
      stats: numbers,
      image,
      name: ctx.nameOf(key),
      frames,
      strip: slot.stripSize ?? "full",
      tappable: isTappable(slot, ctx),
      picked: pickedCount(slot, ctx),
      share: ctx.highlight.share,
      // A host that holds a card the moment asks about is asked about too: its diamond glows, so the frame is not veiled.
      dimmed: isDimmed(slot, ctx) && asked === "",
      beat: ctx.beating.has(slot.id),
      asked,
      was: null,
      bare: slot.covered === true,
      fonts,
      tokens: ctx.tokens,
      backs: ctx.backs,
      t: ctx.t,
      s: ctx.s,
    };
    // A change of exhausted, unconscious or ready is a fade from the look it had (motion.ts, turnOf), whether the avatar also moves or not; its sound and clock are the turn's. A card that is revealed turns over to its frame as a card does.
    const was = lookAtTurn(motion.fromRot);
    const before = motion.fromRot !== motion.toRot && was !== lookOf(numbers) ? <AvatarPiece {...props} was={was} /> : undefined;
    const at = asCard(slot, card);
    const encounter = slot.zone === "staging" || slot.zone === "engaged" || slot.zone === "activeLocation" || slot.zone === "secondActiveLocation";
    const back = motion.flip ? <Back x={at.x} y={at.y} w={at.w} h={at.h} encounter={encounter} backs={ctx.backs} t={ctx.t} s={ctx.s} /> : undefined;
    return (
      <Moving key={`avatar:${slot.id}`} slot={slot} motion={motion} clock={ctx.clock} before={before} back={back}>
        <AvatarPiece {...props} />
      </Moving>
    );
  });
}
