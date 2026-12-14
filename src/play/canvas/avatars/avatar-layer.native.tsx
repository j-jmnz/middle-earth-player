// Every avatar of the table, drawn over the cards (docs/plans/avatar-table-view.md, The layout; docs/design-system-table.md, Canvas): the tinted frames and the fonts
// come from the table that loaded them, so the Cards look never mounts this and never loads a frame. Each avatar is moved by its card's motion as a card is, from and to its frame's box.
import type { SkImage } from "@shopify/react-native-skia";

import type { CardSlot } from "../../layout/layout.ts";
import { Moving } from "../../motion/card-motion.native.tsx";
import { AT_REST } from "../../motion/motion.ts";
import { isDimmed, isTappable, pickedCount, type PieceContext } from "../table-piece.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import { AvatarPiece } from "./avatar-piece.native.tsx";
import type { AvatarFonts } from "./avatar-fonts.native.ts";
import type { AvatarImages } from "./avatar-tints.native.ts";

/** What the Avatars look loads, once: the tinted frames and the fonts. They are held outside the canvas (table-canvas.native.tsx, AvatarTable): the canvas's own reconciler has no `useEffectEvent`, which the frame cache uses. */
export type AvatarAssets = { frames: AvatarImages; fonts: AvatarFonts };

export function AvatarLayer({ slots, ctx, stats, assets }: { slots: readonly CardSlot[]; ctx: PieceContext; stats: (id: string) => AvatarStats | null; assets: AvatarAssets | null }) {
  // The canvas draws no avatar until the frames are tinted: a card in the meantime is not drawn (a frame takes a moment to load, once).
  if (!assets) return null;
  const { frames, fonts } = assets;
  return slots.map((slot) => {
    const numbers = stats(slot.id);
    if (!numbers) return null;
    const key = slot.picture ?? slot.code;
    const image: SkImage | null = ctx.images.get(key) ?? null;
    return (
      <Moving key={`avatar:${slot.id}`} slot={slot} motion={ctx.motions.get(slot.id) ?? AT_REST} clock={ctx.clock}>
        <AvatarPiece
          box={slot}
          stats={numbers}
          image={image}
          name={ctx.nameOf(key)}
          frames={frames}
          strip={slot.stripSize ?? "full"}
          tappable={isTappable(slot, ctx)}
          picked={pickedCount(slot, ctx)}
          dimmed={isDimmed(slot, ctx)}
          beat={ctx.beating.has(slot.id)}
          fonts={fonts}
          tokens={ctx.tokens}
          t={ctx.t}
          s={ctx.s}
        />
      </Moving>
    );
  });
}
