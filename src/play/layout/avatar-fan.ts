// The attachments of an avatar as a row of avatars over their host (docs/plans/avatar-table-view.md, Attachments, shadow cards and tokens): a tap on a host that holds
// a card the open moment asks about opens it, and a tap on one of the cards picks it. Each is a disc, a slot of `underRow` with a full 44 pt tap target, in the
// table's own list so a tap finds it (hits.ts). The row is laid out over the host's box after the table, so no card of the table moves for it. Pure.
import type { CardInstance } from "../../rules/core/state.ts";

import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import { drawnOnAvatar, MIN_TARGET, slotOf } from "./slots.ts";

/** The disc's diameter at Medium, and the gap between two discs' tap targets (none: they touch). */
export const FAN_DISC = 36;

/** What a fan needs of its host: the card and the cards under it (a zone entry has both). */
export type FanHost = Pick<ZoneEntry, "card" | "attached">;

/** The cards a host's frame wears that its fan holds: its attachments and its face-down shadow cards, in the order the table keeps them. */
export function fannedOf(entry: FanHost): readonly CardInstance[] {
  return entry.attached.filter((card) => drawnOnAvatar(entry.card, card));
}

/**
 * The host a fan opens over: the zone entry of the card, or a character fighting an enemy (an enemy's `paired`, which no entry of its own holds) with its attachments from
 * the state. `cardOf` reads a card by id.
 */
export function fanHostOf(entries: Iterable<ZoneEntry>, id: string, cardOf: (id: string) => CardInstance | undefined): FanHost | undefined {
  for (const entry of entries) {
    if (entry.card.id === id) return entry;
    const fighter = entry.paired.find((card) => card.id === id);
    if (fighter) return { card: fighter, attached: fighter.attachments.flatMap((other) => cardOf(other) ?? []) };
  }
  return undefined;
}

/**
 * The row of discs for `cards` above the host's slot, so that the host stays tappable (a second tap on it closes the row): centred on the host, a tap target wide
 * apart (44 pt at least), kept inside the canvas, and in more rows (the last one nearest the host) when they do not fit one. Where the host stands too near the
 * canvas's top for the row, it stands under the host instead. `width` is the canvas's, `scale` the UI scale.
 */
export function fanSlots(host: CardSlot, cards: readonly CardInstance[], width: number, scale: number): CardSlot[] {
  const d = FAN_DISC * scale;
  const pitch = Math.max(MIN_TARGET, d);
  const room = Math.max(pitch, width - 8 * scale);
  const perRow = Math.max(1, Math.floor(room / pitch));
  const rows = Math.ceil(cards.length / perRow);
  const hostMidX = host.x + host.w / 2;
  const gap = 2 * scale;
  const height = rows * pitch;
  const above = host.y - gap - height;
  const top = above >= 4 * scale ? above : host.y + host.h + gap;
  return cards.map((card, at) => {
    const row = Math.floor(at / perRow);
    const inRow = Math.min(perRow, cards.length - row * perRow);
    const left = hostMidX - (inRow * pitch) / 2;
    const clamped = Math.min(Math.max(left, 4 * scale), width - 4 * scale - inRow * pitch);
    const x = clamped + (at - row * perRow) * pitch + (pitch - d) / 2;
    const y = top + row * pitch + (pitch - d) / 2;
    const rect: Rect = { x, y, w: d, h: d };
    return { ...slotOf(card, host.zone, "attachment", rect), underRow: true as const };
  });
}
