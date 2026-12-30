// The pieces the table's layout places cards with (layout.ts, play-area.ts): a card's slot, its footprint in a row, a row's left
// edges, and the cards peeking out under a host. Pure.
import { isReanimatedCode } from "../../rules/core/printed.ts";
import { isExhausted, type CardInstance } from "../../rules/core/state.ts";

import { heldStrip } from "./held.ts";
import type { CardSlot, Rect, SlotKind, SlotZone } from "./layout.ts";
import type { ZoneEntry, ZoneId } from "../store/selectors.ts";
import { pictureKey } from "../canvas/picture-key.ts";
import { isPrisoner } from "../store/selectors.ts";

export const ASPECT = 1.4;

export const MIN_TARGET = 44;

// Characters fighting the same enemy, and a guard over the objective it guards, overlap by this much of a card.
export const PAIR_STEP = 0.72;

export const PEEK = 10;

// The sizes the layout works in, at one UI scale.
export type Metrics = { scale: number; gutter: number; gap: number; peek: number; handMin: number; mark: number };

/** A hand card of the player asked now: at the table that shows both players (halves.ts) the other player's hand is drawn too, and is read, not played. */
export const inHand = (slot: CardSlot): boolean => slot.zone === "hand" && slot.kind === "card" && slot.other !== true;

export function slotOf(card: CardInstance, zone: SlotZone, kind: SlotKind, rect: Rect, landscape = false, tilt = 0): CardSlot {
  return {
    ...rect,
    id: card.id,
    // An enemy grappled with a location is facedown and unnamed: its slot is a back and carries no code (a card's code names it and draws its picture).
    code: card.zone === "grappled" ? "" : card.code,
    ...(card.face === "B" ? { picture: pictureKey(card) } : {}),
    zone,
    kind,
    exhausted: isExhausted(card),
    ...(card.unconscious === true ? { unconscious: true as const } : {}),
    ...(card.loot === true ? { loot: true as const } : {}),
    faceDown: card.face === "down",
    landscape,
    resources: card.resources,
    damage: card.damage,
    progress: card.progress,
    tilt,
    count: 0,
    committed: card.committed,
    ...(card.face === "down" && isPrisoner(card) ? { held: true as const } : {}),
    ...(isReanimatedCode(card.code) ? { dead: true as const } : {}),
  };
}

// The width a card takes in a row: an exhausted card is turned sideways.
export function footprint(card: CardInstance, size: { w: number; h: number }): number {
  return isExhausted(card) ? size.h : size.w;
}

// Left edges for items of these widths across a row from `x` to `x + width`: spaced by one gap, squeezed (overlapping) when
// they do not fit.
export function rowXs(widths: readonly number[], x: number, width: number, gap: number): number[] {
  if (widths.length === 0) return [];
  const natural = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  const squeeze = widths.length > 1 && natural > width ? (natural - width) / (widths.length - 1) : 0;
  const xs: number[] = [];
  let at = x;
  for (const w of widths) {
    xs.push(at);
    at += w + gap - squeeze;
  }
  return xs;
}

/** The room an engaged enemy's face-up shadow cards take beside it, each `shadow` wide with half a gap after it (the Cards look's group and the avatar's both). */
export function faceUpShadowRoom(entry: ZoneEntry, shadow: number, m: Metrics): number {
  const faceUp = entry.attached.filter((card) => card.zone === "shadow" && card.face !== "down").length;
  return faceUp * (shadow + m.gap / 2);
}

// A card at the left edge `x` of its footprint: an exhausted card is drawn centered in its sideways footprint.
export function cardRect(card: CardInstance, x: number, y: number, size: { w: number; h: number }): Rect {
  const offset = isExhausted(card) ? (size.h - size.w) / 2 : 0;
  return { x: x + offset, y, w: size.w, h: size.h };
}

// A card peeking out under its host: the slot of the card, but a facedown card of The Steward's Fear's underworld stack (`entry.stacked`) carries no code, as a grappled enemy does, and opens its host.
export function slotUnder(entry: ZoneEntry, card: CardInstance, zone: SlotZone, kind: SlotKind, rect: Rect, landscape = false): CardSlot {
  const slot = slotOf(card, zone, kind, rect, landscape);
  return entry.stacked?.includes(card.id) ? { ...slot, code: "", opens: entry.card.id } : slot;
}

// How many peeks a card under its host shows: an attachment one, a held character (a hero, an ally or Abaan an encounter card holds) a taller strip that reads its name and owner.
export const HELD_STRIP = 2.6;
const peeksOf = (card: CardInstance): number => (heldStrip(card) ? HELD_STRIP : 1);

/**
 * Whether the Avatars look draws a card under its host as a mark on the avatar, not a peek: an attachment is a diamond on the host's frame and a face-down
 * shadow card a disc at its lower left (docs/design-system-table.md, Avatars). A held character, a loot card and every
 * other card a host holds stay peeks.
 */
export function drawnOnAvatar(host: CardInstance, card: CardInstance): boolean {
  if (card.zone === "shadow") return card.face === "down";
  return host.attachments.includes(card.id) && !heldStrip(card) && card.loot !== true;
}

// The cards that peek under a host: all of them in the Cards look, and in the Avatars look (`avatar`) those its frame does not wear.
function peeking(entry: ZoneEntry, avatar: boolean): CardInstance[] {
  const under = entry.attached.filter((attached) => !(attached.zone === "shadow" && attached.face !== "down"));
  return avatar ? under.filter((attached) => !drawnOnAvatar(entry.card, attached)) : under;
}

// What a host shows under it: attachments and face-down shadow cards one peek each; a loot pile of more than one card (Ambush at Erelas) one peek, its last card, with the count, so a long pile never pushes the heroes off the screen.
function shownUnder(entry: ZoneEntry, avatar = false): { card: CardInstance; stack?: number }[] {
  const under = peeking(entry, avatar);
  const loot = under.filter((attached) => attached.loot === true);
  if (loot.length < 2) return under.map((card) => ({ card }));
  const last = loot[loot.length - 1];
  return under.filter((card) => card.loot !== true || card === last).map((card) => (card === last ? { card, stack: loot.length } : { card }));
}

// Attachments and face-down shadow cards peek out from under the host, the most recent lowest; each shows its own strip, so a held character's is taller.
export function placeUnder(entry: ZoneEntry, zone: ZoneId, rect: Rect, out: CardSlot[], faceUpShadows: CardInstance[], peek: number, avatar = false): void {
  const under = shownUnder(entry, avatar);
  under.forEach(({ card: attached, stack }, at) => {
    const kind: SlotKind = attached.zone === "shadow" ? "shadow" : "attachment";
    const depth = under.slice(at).reduce((sum, shown) => sum + peeksOf(shown.card), 0);
    const slot = slotUnder(entry, attached, zone, kind, { x: rect.x, y: rect.y + depth * peek, w: rect.w, h: rect.h });
    const shown = heldStrip(attached) ? { ...slot, strip: HELD_STRIP } : slot;
    out.push(stack != null ? { ...shown, stack } : shown);
  });
  faceUpShadows.push(...entry.attached.filter((attached) => attached.zone === "shadow" && attached.face !== "down"));
}

// The deepest stack of peeks under one card of these entries, in peeks: attachments and face-down shadow cards one each, a held character 2.6, a loot pile one.
// `look`: the Avatars look's footing of a card; a host that is an avatar wears its attachments and face-down shadow cards, so they take no room.
export function deepestUnder(entries: readonly ZoneEntry[], look?: (card: CardInstance) => unknown): number {
  return Math.max(0, ...entries.map((entry) => shownUnder(entry, look != null && look(entry.card) != null).reduce((sum, shown) => sum + peeksOf(shown.card), 0)));
}

// The deepest stack of these entries when a held character is among them, else 0: the staging row keeps this much room under it (layout.ts) only for such a row, so no other table moves.
export function heldDepth(entries: readonly ZoneEntry[]): number {
  return entries.some((entry) => entry.attached.some(heldStrip)) ? deepestUnder(entries) : 0;
}

// The depth in peeks the staging row hangs below its cards where the table stacks what lies under a card (placeStaging): a card with more than one card under it shows one peek and a count, one with a single card (a held character's strip too) shows it whole.
export function stackedDepth(entries: readonly ZoneEntry[], look?: (card: CardInstance) => unknown): number {
  return Math.max(0, ...entries.map((entry) => {
    const under = peeking(entry, look != null && look(entry.card) != null);
    return under.length > 1 ? 1 : under.reduce((sum, attached) => sum + peeksOf(attached), 0);
  }));
}

/** Whether a card of these entries holds a character under it with a strip (held.ts): the rows then hang deeper than the three peeks cardSize keeps. */
export const holdsStrip = (entries: readonly ZoneEntry[]): boolean => entries.some((entry) => entry.attached.some(heldStrip));

// One peek under a card of the left column (the quest stage, an active location) that holds cards, with the count when there are several: the last put is the one that shows. `landscape` is a sideways card's (the quest stage).
export function placeCounted(entry: ZoneEntry, zone: ZoneId, rect: Rect, out: CardSlot[], peek: number, landscape = false, avatar = false): void {
  const under = peeking(entry, avatar);
  const last = under[under.length - 1];
  if (!last) return;
  const slot = slotUnder(entry, last, zone, last.zone === "shadow" ? "shadow" : "attachment", { x: rect.x, y: rect.y + peeksOf(last) * peek, w: rect.w, h: rect.h }, landscape);
  const shown = heldStrip(last) ? { ...slot, strip: HELD_STRIP } : slot;
  out.push(under.length > 1 ? { ...shown, stack: under.length } : shown);
}

// One peek under a staging card that holds more than one card, with the count: a grappled arm, Black Key on the Raider Flagship (the last put is the one that shows).
export function placeStaging(entry: ZoneEntry, rect: Rect, out: CardSlot[], m: Metrics, avatar = false): void {
  const under = peeking(entry, avatar);
  if (under.length <= 1) {
    placeUnder(entry, "staging", rect, out, [], m.peek, avatar);
    return;
  }
  const last = under[under.length - 1] as CardInstance;
  out.push({ ...slotUnder(entry, last, "staging", last.zone === "shadow" ? "shadow" : "attachment", { x: rect.x, y: rect.y + m.peek, w: rect.w, h: rect.h }), stack: under.length });
}
