// The attachments of an avatar as a row of avatars over their host (docs/plans/avatar-table-view.md, Attachments, shadow cards and tokens): a tap on a host that holds
// a card the open moment asks about opens it, and a tap on one of the cards picks it. Each is a disc, a slot of `underRow` with a full 44 pt tap target, in the
// table's own list so a tap finds it (hits.ts). The row is laid out over the host's box after the table, so no card of the table moves for it. Pure.
import type { CardInstance } from "../../rules/core/state.ts";

import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import { drawnOnAvatar, MIN_TARGET, slotOf } from "./slots.ts";

/** The disc's diameter at Medium, and the gap between two discs' tap targets (none: they touch). */
export const FAN_DISC = 36;

/** The cards a host's frame wears that its fan holds: its attachments and its face-down shadow cards, in the order the table keeps them. */
export function fannedOf(entry: ZoneEntry): readonly CardInstance[] {
  return entry.attached.filter((card) => drawnOnAvatar(entry.card, card));
}

/**
 * The row of discs for `cards` over the host's slot: centred on the host, a tap target wide apart (44 pt at least), kept inside the canvas, and in more rows (the
 * last one nearest the host) when they do not fit one. `width` is the canvas's, `scale` the UI scale.
 */
export function fanSlots(host: CardSlot, cards: readonly CardInstance[], width: number, scale: number): CardSlot[] {
  const d = FAN_DISC * scale;
  const pitch = Math.max(MIN_TARGET, d);
  const room = Math.max(pitch, width - 8 * scale);
  const perRow = Math.max(1, Math.floor(room / pitch));
  const rows = Math.ceil(cards.length / perRow);
  const hostMid = { x: host.x + host.w / 2, y: host.y + host.h / 2 };
  return cards.map((card, at) => {
    const row = Math.floor(at / perRow);
    const inRow = Math.min(perRow, cards.length - row * perRow);
    const left = hostMid.x - (inRow * pitch) / 2;
    const clamped = Math.min(Math.max(left, 4 * scale), width - 4 * scale - inRow * pitch);
    const x = clamped + (at - row * perRow) * pitch + (pitch - d) / 2;
    const y = hostMid.y - d / 2 + (row - (rows - 1) / 2) * pitch;
    const rect: Rect = { x, y, w: d, h: d };
    return { ...slotOf(card, host.zone, "attachment", rect), underRow: true as const };
  });
}
