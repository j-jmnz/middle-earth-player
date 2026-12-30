// The order the player keeps their hand in (docs/design-system-table.md, Order the hand; user request, 2026-12-29): a list of card ids for each seat, which only says how the
// hand is drawn. The engine's `seat.hand` never moves: a random discard picks a card by its place in it, so moving a card there would change which card is discarded, and an
// online game would leave the other player's. A card the list does not name is drawn at the right end, in the order it was drawn from the deck; an empty list is the hand as drawn.
import type { PrintedCard } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { SPHERE_ORDER } from "../../ui/icon-map.ts";

/** Each seat's order, by seat. */
export type HandOrders = readonly (readonly string[])[];
export const NO_ORDERS: HandOrders = [];
const DRAWN: readonly string[] = [];

/** What Sort hand offers, in the order its list shows them. */
export const HAND_SORTS = ["type", "cost", "sphere", "drawn"] as const;
export type HandSort = (typeof HAND_SORTS)[number];

export const orderOf = (orders: HandOrders, seat: number): readonly string[] => orders[seat] ?? DRAWN;

/** The hand's items in the player's order: the ones it names first, then the others as they came. The same array when the order moves none of them. */
export function inHandOrder<T>(items: readonly T[], order: readonly string[], idOf: (item: T) => string): readonly T[] {
  if (order.length === 0 || items.length < 2) return items;
  const at = new Map(order.map((id, index) => [id, index]));
  const place = (item: T) => at.get(idOf(item)) ?? order.length;
  // Sorted copies, not `toSorted`, which the phone's JavaScript engine may not have.
  const sorted = [...items].sort((a, b) => place(a) - place(b));
  return sorted.every((item, index) => item === items[index]) ? items : sorted;
}

/** The hand's ids with one card moved to place `to` (0 is the left end), the others keeping their order. */
export function withMoved(ids: readonly string[], cardId: string, to: number): readonly string[] {
  if (!ids.includes(cardId)) return ids;
  const others = ids.filter((id) => id !== cardId);
  const at = Math.min(others.length, Math.max(0, to));
  return [...others.slice(0, at), cardId, ...others.slice(at)];
}

const TYPES: readonly string[] = ["ally", "attachment", "event", "player-side-quest"];
const rank = (list: readonly string[], value: string | null | undefined): number => {
  const at = value == null ? -1 : list.indexOf(value);
  return at < 0 ? list.length : at;
};
// X stands after every number and a card with no cost after X.
const costOf = (card: PrintedCard | undefined): number => card?.cost ?? (card?.costX ? 1000 : 1001);

type Printed = PrintedCard | undefined;
type Compare = (a: Printed, b: Printed) => number;
const byType: Compare = (a, b) => rank(TYPES, a?.type) - rank(TYPES, b?.type);
const byCost: Compare = (a, b) => costOf(a) - costOf(b);
const bySphere: Compare = (a, b) => rank(SPHERE_ORDER, a?.sphere) - rank(SPHERE_ORDER, b?.sphere);
const byName: Compare = (a, b) => (a?.name ?? "").localeCompare(b?.name ?? "", "en");

// Each sort's own key, then what tells its equals apart; the copies of one card end up side by side.
const KEYS: Readonly<Record<Exclude<HandSort, "drawn">, readonly Compare[]>> = {
  type: [byType, byCost, bySphere, byName],
  cost: [byCost, byType, bySphere, byName],
  sphere: [bySphere, byType, byCost, byName],
};

/** The order Sort hand gives a hand: a list of its ids, or the empty list for As drawn. */
export function sortedHand(ids: readonly string[], sort: HandSort, printed: (cardId: string) => Printed): readonly string[] {
  if (sort === "drawn") return DRAWN;
  const keys = KEYS[sort];
  return [...ids].sort((a, b) => {
    const [one, other] = [printed(a), printed(b)];
    for (const compare of keys) {
      const by = compare(one, other);
      if (by !== 0) return by;
    }
    return 0;
  });
}

/**
 * The orders after a move: a card that came into a hand is taken off its seat's list, so one drawn again goes to the right end and not back to a place it once had. A card
 * that left keeps its place on the list until the hand is ordered again, so an Undo puts it back where it was. A new deal (an online table that plays again) starts with none.
 * The same array when nothing changed.
 */
export function afterDraw(orders: HandOrders, before: ScenarioState, after: ScenarioState): HandOrders {
  if (before.seed !== after.seed || before.scenarioId !== after.scenarioId) return NO_ORDERS;
  let changed = false;
  const next = orders.map((order, seat) => {
    const now = after.seats[seat]?.hand;
    const was = before.seats[seat]?.hand;
    if (order.length === 0 || !now || !was || now === was) return order;
    const came = new Set(now.filter((id) => !was.includes(id)));
    if (!order.some((id) => came.has(id))) return order;
    changed = true;
    return order.filter((id) => !came.has(id));
  });
  return changed ? next : orders;
}

/** The orders with one seat's set. */
export function withOrder(orders: HandOrders, seat: number, order: readonly string[]): HandOrders {
  return Array.from({ length: Math.max(orders.length, seat + 1) }, (_, at) => (at === seat ? order : orderOf(orders, at)));
}
