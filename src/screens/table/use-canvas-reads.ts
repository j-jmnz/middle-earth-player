// What the table canvas reads of a card from the state it is handed (table-canvas-types.ts): the engine's numbers on a card and, in the Avatars look, its avatar numbers.
// Both close over the reduce context only, so the canvas's props stay the same while the game moves on.
import { useCallback } from "react";

import { avatarStats } from "../../play/cards/avatar/avatar-stats.ts";
import { slotNumbers } from "../../play/cards/card-effects.ts";
import type { TableCanvasProps } from "../../play/canvas/table-canvas-types.ts";

export function useCanvasReads(ctx: Parameters<typeof avatarStats>[1]): Pick<TableCanvasProps, "info" | "avatars"> {
  const info = useCallback<TableCanvasProps["info"]>((now, seat, cardId) => slotNumbers(now, ctx, cardId, seat), [ctx]);
  const avatars = useCallback<TableCanvasProps["avatars"]>((now, cardId) => avatarStats(now, ctx, cardId), [ctx]);
  return { info, avatars };
}
