// What the other player's marks are on this player's table (docs/design-system-table.md, Live signals): from the board's last view and Point of each seat and the canvas's card slots, the rings, the ghost of a dragged
// card and the tags for a card in a closed hand. Pure. A mark on a card this table does not draw (another seat's area, a card that left, a folded row) is not shown. One card has one ring for each seat, with the label
// of the strongest mark on it: a Point, then a card open large, then a pick, then a look.
import { readPlace, SpotSchema, type CardPhrase, type Place, type Seat, type ViewSignal } from "../../../campaign/online/protocol";
import type { Marks } from "../../../campaign/online";
import { slotBounds } from "../../../play/layout/hits";
import type { CardSlot, Rect } from "../../../play/layout/layout";
import type { SpotRect } from "../../../play/layout/spots";
import { createPlacer, fitName, type Placer } from "./chip-place";
import { aboutToWords, handMark, markName, movesMark, phraseMark, placeName, pointMark, pointsAtPlace, readsMark, youPointAt, youSay, YOU_POINT_HERE, type PlaceWord } from "../../../play/words/online/signals";

export type Mark =
  /** A ring on a card and its chip (`box`: where the chip is drawn, clear of the words of empty zones, the cards and the other chips). `point`: the Point's count, which starts the flash again. */
  | { kind: "ring"; key: string; seat: Seat; rect: Rect; label: string; box: Rect; point: number | null; card: string; why: "look" | "pick" | "open" | "point"; say?: CardPhrase }
  /** The place a dragged card is at, as a card-sized ghost centred on the point, with its chip. */
  | { kind: "ghost"; key: string; seat: Seat; x: number; y: number; w: number; h: number; label: string; box: Rect }
  /** A card in a hand that is closed: no card to ring, so a tag says so. */
  | { kind: "tag"; key: string; seat: Seat; label: string; box: Rect }
  /** A Point at a place that is not a card: a ring on the place's rect and a chip that says where (`label`). `point` is the Point's count. */
  | { kind: "spot"; key: string; seat: Seat; rect: Rect; label: string; point: number; box: Rect }
  /** The other player has armed a dock button: a small sign that says what it is about to do. */
  | { kind: "armed"; key: string; seat: Seat; label: string; box: Rect };

export type MarkContext = {
  /** This player's seat; null for a spectator, who sees both seats' marks. */
  me: number | null;
  names: readonly string[];
  slots: readonly CardSlot[];
  /** The places of the table a Point can name besides a card, with their rects. */
  spots: readonly SpotRect[];
  /** The rects of the words the canvas draws in an empty zone; a chip keeps clear of them. */
  words: readonly Rect[];
  /** The room held for what stands over the canvas, such as the line at its foot; a chip keeps clear of it. */
  reserved?: readonly Rect[];
  openHands: boolean;
  /** The printed type of a card by its instance, for the label of a drag. */
  typeOf: (cardId: string) => string | null;
  /** The UI scale, which a chip's size follows. Default 1. */
  scale?: number;
  /** The canvas's size, which a drag's point is a share of. */
  frame: { width: number; height: number };
  /** This player's own Point, which they see as the other player does for a moment: a card place or a place, and the count. */
  echo?: { at: string; count: number; say?: CardPhrase } | null;
};

const STRENGTH = { look: 0, pick: 1, open: 2, point: 3 } as const;
type Why = keyof typeof STRENGTH;

const nameOf = (names: readonly string[], seat: Seat): string => names[seat] ?? `Player ${seat + 1}`;
const DEFAULT_CARD = { w: 51, h: 71 };
/** The height of a pile's caption under it (the canvas's small font), in points at Medium. */
const CAPTION_H = 16;

function slotOf(slots: readonly CardSlot[], id: string): CardSlot | undefined {
  return slots.find((slot) => slot.id === id && slot.kind !== "pile" && slot.zone !== "hand");
}

function boundsOf(slot: CardSlot): Rect {
  const { x, y, w, h } = slotBounds(slot);
  return { x, y, w, h };
}

function labelFor(why: Why, name: string, self: boolean, say?: CardPhrase): string {
  if (why === "point" && say !== undefined) return self ? youSay(say) : fitName(name, (shown) => phraseMark(shown, say));
  if (why === "point") return self ? YOU_POINT_HERE : fitName(name, pointMark);
  return why === "open" ? readsMark(name) : markName(name);
}

/** The words for a spot as the reader says it ("your deck", "Gimli's deck", "the staging area"). */
export function spotWords(spot: string, names: readonly string[], me: number | null): string {
  const [word, seat] = spot.split(":");
  const owner = seat === undefined ? null : Number(seat);
  return placeName(word as PlaceWord, owner === null ? null : { name: nameOf(names, owner as Seat), mine: owner === me });
}

/** The placer for a table's chips: it keeps clear of every card, the pile captions, the words of empty zones and the room held for the prepared line. Make one for the marks of the other player and this player's own. */
export function placerOf(c: MarkContext): Placer {
  const s = c.scale ?? 1;
  const captions = c.slots.filter((slot) => slot.kind === "pile").map((slot) => ({ x: slot.x, y: slot.y + slot.h, w: slot.w, h: CAPTION_H * s }));
  return createPlacer(c.frame, s, { slots: c.slots.map(boundsOf), words: [...c.words, ...captions], reserved: c.reserved ?? [] });
}

/** A mark and the way its chip is placed: `ask` is what the placer is asked, `rank` the order (strongest first). */
type Draft = { mark: Mark; rank: number; ask: ((placer: Placer) => Rect) | null };

const RANK = { point: 0, open: 1, pick: 2, look: 3, armed: 4, ghost: 5, tag: 6 } as const;
const ORIGIN = { x: 0, y: 0, w: 0, h: 0 };

/** A place's rect as the chip is placed against it: a threat dial stands above the canvas (a negative y), so for the chip it sits just over the canvas's top edge. */
const placedRect = (rect: Rect): Rect => (rect.y < 0 ? { ...rect, y: -rect.h } : rect);

/** The rings and tags of one seat's view and Point. `self`: the Point is this player's own, as the echo shows it. */
function viewMarks(seat: Seat, view: ViewSignal | undefined, point: { at: Place; count: number; say?: CardPhrase } | undefined, c: MarkContext, self: boolean): Draft[] {
  const name = nameOf(c.names, seat);
  const drafts: Draft[] = [];
  // The strongest reason for each card; a place in a closed hand stands for itself.
  const onCard = new Map<string, { why: Why; count: number | null }>();
  const tags = new Set<Why>();
  const add = (place: Place | null | undefined, why: Why, count: number | null = null): void => {
    if (place === null || place === undefined) return;
    const read = readPlace(place);
    const slot = read.id === null ? undefined : read.where === "table" || c.openHands ? slotOf(c.slots, read.id) : undefined;
    if (!slot) {
      if (read.where === "hand") tags.add(why);
      return;
    }
    const held = onCard.get(slot.id);
    if (!held || STRENGTH[why] > STRENGTH[held.why]) onCard.set(slot.id, { why, count });
  };
  add(view?.l, "look");
  add(view?.p, "pick");
  add(view?.o, "open");
  const spot = point === undefined ? null : SpotSchema.safeParse(point.at);
  if (spot?.success !== true) add(point?.at, "point", point?.count ?? null);
  for (const [id, { why, count }] of onCard) {
    const slot = slotOf(c.slots, id);
    if (!slot) continue;
    const rect = boundsOf(slot);
    const label = labelFor(why, name, self, why === "point" ? point?.say : undefined);
    const prefer = why === "point" ? "below" : "above";
    const tappable = count !== null;
    drafts.push({ rank: RANK[why], ask: (placer) => placer.near({ label, rect, prefer, tappable }), mark: { kind: "ring", key: `${seat}:ring:${id}${count === null ? "" : `:${count}`}`, seat, rect, label, box: ORIGIN, point: count, card: id, why, ...(why === "point" && point?.say !== undefined ? { say: point.say } : {}) } });
  }
  if (spot?.success === true && point) {
    const place = c.spots.find((one) => one.spot === spot.data);
    const words = spotWords(spot.data, c.names, c.me);
    const label = self ? youPointAt(words) : fitName(name, (shown) => pointsAtPlace(shown, words));
    if (place) drafts.push({ rank: RANK.point, ask: (placer) => placer.near({ label, rect: placedRect(place.rect), prefer: "above", tappable: true }), mark: { kind: "spot", key: `${seat}:spot:${spot.data}:${point.count}`, seat, rect: place.rect, label, point: point.count, box: ORIGIN } });
  }
  if (tags.size > 0) {
    const label = handMark(name);
    drafts.push({ rank: RANK.tag, ask: (placer) => placer.near({ label, rect: { x: c.frame.width / 2, y: c.frame.height - 6, w: 0, h: 0 }, prefer: "above" }), mark: { kind: "tag", key: `${seat}:tag`, seat, label, box: ORIGIN } });
  }
  if (view?.d) {
    const read = readPlace(view.d.at);
    const known = read.id !== null && (read.where === "table" || c.openHands);
    const slot = read.id !== null ? slotOf(c.slots, read.id) : undefined;
    const size = slot ? { w: slot.w, h: slot.h } : (c.slots[0] ? { w: c.slots[0].w, h: c.slots[0].h } : DEFAULT_CARD);
    const x = view.d.x * c.frame.width;
    const y = view.d.y * c.frame.height;
    const label = movesMark(name, known && read.id !== null ? c.typeOf(read.id) : null);
    drafts.push({ rank: RANK.ghost, ask: (placer) => placer.near({ label, rect: { x: x - size.w / 2, y: y - size.h / 2, w: size.w, h: size.h }, prefer: "above" }), mark: { kind: "ghost", key: `${seat}:ghost`, seat, x, y, ...size, label, box: ORIGIN } });
  }
  return drafts;
}

/** The marks of the other seat (both for a spectator), and this player's own Point while its echo shows. `placer` places each chip (made from the same context by default), the strongest marks first. */
export function marksOf(board: Marks, c: MarkContext, placer: Placer = placerOf(c)): Mark[] {
  const drafts = ([0, 1] as const).flatMap((seat): Draft[] => {
    if (seat === c.me) return c.echo ? viewMarks(seat, undefined, c.echo, c, true) : [];
    const what = board.armed[seat];
    const label = what === undefined ? "" : aboutToWords(nameOf(c.names, seat), what);
    const armed: Draft[] = what === undefined ? [] : [{ rank: RANK.armed, ask: (made) => made.edge({ label, top: c.frame.height - 82 * (c.scale ?? 1) }), mark: { kind: "armed", key: `${seat}:armed:${what}`, seat, label, box: ORIGIN } }];
    return [...viewMarks(seat, board.views[seat], board.points[seat], c, false), ...armed];
  });
  // The rings other marks draw: a chip keeps out of a ringed place, which a card in it or beside it would otherwise be placed in.
  placer.rings(drafts.flatMap((draft) => (draft.mark.kind === "spot" ? [draft.mark.rect] : [])));
  const boxes = new Map<Draft, Rect>();
  for (const draft of [...drafts].sort((a, b) => a.rank - b.rank)) if (draft.ask) boxes.set(draft, draft.ask(placer));
  return drafts.map((draft) => ({ ...draft.mark, box: boxes.get(draft) ?? ORIGIN }) as Mark);
}
