// The table that shows both players of a two-handed game (docs/design-system-table.md, Both players): the shared cards in one row at the top (the quest card, the active location, staging, the encounter
// piles) with the dock at its right end, and under it two even halves. Player 1's half is always the left one: a half never moves or grows when the other player is asked, it only wears the mark of the
// player who is asked. Both halves hold their rows at the same heights, at one card size. Pure geometry, from the same row functions as the table of one seat (layout.ts).
import type { CardInstance } from "../../rules/core/state.ts";

import { SECOND_DECKS, SECOND_DISCARDS, seatPile } from "../store/pile-ids.ts";
import { touch } from "../../ui/ui-scale.ts";
import { avatarPlayPlan, placeAvatarPlay } from "./avatar-play.ts";
import { bandHeights, holdsCard, keepsOrder, unitOf, type AvatarSpec } from "./avatar-rows.ts";
import { withPreviewIn } from "./fight-preview.ts";
import { placeHand } from "./hand-fan.ts";
import { CARD_MAX, CARD_MIN, heldRoom, LEFT, VICTORY_FAN, type CardSlot, type CombatMark, type FoldPlace, type HalfPlace, type LayoutOptions, type LayoutViews, type PileViews, type Rect, type TableLayout, type TablePiles } from "./layout.ts";
import { lookSlots } from "./look-strip.ts";
import { attachedSlots, pileSlot, secondPlaces, secondSlots } from "./pile-slot.ts";
import { placeLocations, placeStage } from "./place-quest.ts";
import { PLAY_FLOOR, placePlay, playPlan } from "./play-area.ts";
import { placeEngaged, placeRow, type RowFolding } from "./row-place.ts";
import { ASPECT, deepestUnder, MIN_TARGET, stackedDepth, type Metrics } from "./slots.ts";
import { HAND_SHOW, metricsOf } from "./table-metrics.ts";
import { DOWN, downGaps, SLACK } from "./table-spacing.ts";
import { withTokenRoom } from "./token-room.ts";

/** One player's side of the table: what stands in their half. `deckTop` and `deckShown` as in LayoutOptions, for that seat's deck. */
export type HalfViews = { seat: number; views: LayoutViews; piles: PileViews; deckTop?: CardInstance | null; deckShown?: CardInstance | null };

/** `dock`: the width of the dock at the right end of the shared row. */
export type HalvesOptions = Omit<LayoutOptions, "column" | "reach" | "small" | "deckTop" | "deckShown"> & { dock: number };

// The shared row's height, in Medium's points: a card at its cap with two peeks under it.
const ROW = 200;
// The dock's width: wider where the window has the room, since its words stand in a band and not in a column.
const DOCK = { wide: 316, narrow: 290, from: 1100 };
// The cards a half's rows and the staging area hold across before they squeeze.
const ACROSS_HALF = 5;
const ACROSS_STAGING = 3;
// The most the break between the active location and staging adds to a gutter.
const BREAK = 2;
// The width a seat's threat dial takes at the left of its half.
export const DIAL_COLUMN = 60;
// The dial with its name under it.
const DIAL_HEIGHT = 84;
// The word under a pile, and the room above the deck for Sphere totals (sphere-tally.ts).
const WORD = 14;
const TALLY = 18;

/** How wide the dock is at the right end of the shared row, for a table `width` points wide. */
export function halvesDock(width: number, scale: number): number {
  return Math.round((width / scale > DOCK.from ? DOCK.wide : DOCK.narrow) * scale);
}

export type HalvesFrame = { row: number; halves: readonly [Rect, Rect] };

/** The shared row's height and the grounds of the two halves on a canvas `width` by `height`: they follow from the window alone, so nothing in the game moves them. */
export function halvesFrame(width: number, height: number, scale: number): HalvesFrame {
  const gutter = metricsOf(scale).gutter;
  const row = Math.round(ROW * scale);
  const w = Math.floor((width - 3 * gutter) / 2);
  const half = (x: number): Rect => ({ x, y: row, w, h: height - row });
  return { row, halves: [half(gutter), half(width - gutter - w)] };
}

/** Where each half's threat dial stands: in the top left corner of its ground. It follows from the window alone, so a dial never moves. */
export function halfDials(width: number, height: number, scale: number): readonly [Rect, Rect] {
  const { row, halves } = halvesFrame(width, height, scale);
  const gutter = metricsOf(scale).gutter;
  const dial = (half: Rect): Rect => ({ x: half.x + gutter, y: row + gutter, w: Math.round(DIAL_COLUMN * scale), h: DIAL_HEIGHT * scale });
  return [dial(halves[0]), dial(halves[1])];
}

/** The column at the left of a half, for the dial and the piles, beside cards `card` wide. */
function sideColumn(cardW: number, m: Metrics): { w: number; pile: { w: number; h: number } } {
  const pileW = Math.floor((cardW * LEFT - m.gap) / 2);
  return { w: Math.max(pileW, Math.round(DIAL_COLUMN * m.scale)), pile: { w: pileW, h: Math.round(pileW * ASPECT) } };
}

const sized = (w: number, scale: number): { w: number; h: number } => {
  const capped = Math.max(Math.round(CARD_MIN * scale), Math.floor(Math.min(w, CARD_MAX * scale)));
  return { w: capped, h: Math.round(capped * ASPECT) };
};

/** The card both halves use: the engaged row, two rows of the play area at its smallest card (PLAY_FLOOR) and the hand's strip down, the side column and five cards across. `extra` is the height a held character's strip takes (layout.ts, heldRoom). */
export function halfCard(half: { w: number; h: number }, scale: number, bottom = 0, extra = 0): { w: number; h: number } {
  const m = metricsOf(scale);
  const room = half.h - bottom - m.gutter - 3 * m.gap - 4 * m.peek - extra;
  const rows = 1 + 2 * PLAY_FLOOR;
  const byHeight = Math.min(room / (rows + HAND_SHOW), (room - m.handMin) / rows) / ASPECT;
  const across = half.w - 3 * m.gutter - (ACROSS_HALF - 1) * m.gap;
  const byWidth = Math.min((across + m.gap / 2) / (LEFT / 2 + ACROSS_HALF), (across - DIAL_COLUMN * scale) / ACROSS_HALF);
  return sized(Math.min(byHeight, byWidth), scale);
}

/** The card of the shared row: as tall as the row allows, and narrow enough for the quest card, the active location, the piles and three cards in staging. */
export function sharedCard(width: number, scale: number, pilesAcross: number, peeks: number): { w: number; h: number } {
  const m = metricsOf(scale);
  const byHeight = (ROW * scale - m.gutter - m.peek * Math.max(1, peeks) - m.gap) / ASPECT;
  const gaps = 4 * m.gutter + (pilesAcross + ACROSS_STAGING) * m.gap;
  return sized(Math.min(byHeight, (width - gaps) / (LEFT + 1 + (LEFT / 2) * pilesAcross + ACROSS_STAGING)), scale);
}

// A character of one player that fights an enemy of the other stands beside that enemy, and leaves its own play area.
function withoutFighters(halves: readonly HalfViews[]): readonly HalfViews[] {
  const fighting = new Set(halves.flatMap((half) => half.views.engaged.entries.flatMap((entry) => entry.paired.map((card) => card.id))));
  if (fighting.size === 0) return halves;
  return halves.map((half) => {
    const entries = half.views.play.entries.filter((entry) => !fighting.has(entry.card.id));
    return entries.length === half.views.play.entries.length ? half : { ...half, views: { ...half.views, play: { ...half.views.play, entries } } };
  });
}

/** The table for both seats, `halves` in the order they stand (Player 1's first) and `acting` the seat asked now. With a Portrait size other than Medium it is Medium's wherever the size would break its order, as tableLayout does. */
export function halvesLayout(width: number, height: number, halves: readonly [HalfViews, HalfViews], acting: number, options: HalvesOptions): TableLayout {
  const factor = options.avatars && options.portraitFactor != null ? options.portraitFactor : 1;
  const own = halvesAt(width, height, halves, acting, options);
  if (factor === 1) return own;
  const medium = halvesAt(width, height, halves, acting, { ...options, portraitFactor: 1 });
  return keepsOrder(own, medium, factor) ? own : medium;
}

function halvesAt(width: number, height: number, given: readonly [HalfViews, HalfViews], acting: number, options: HalvesOptions): TableLayout {
  const seats = withoutFighters(options.preview ? withPreviewIn(given, options.preview) : given);
  const bottom = options.bottomInset ?? 0;
  const scale = options.scale ?? 1;
  const m = metricsOf(scale);
  const { gutter, gap, peek } = m;
  const stacks = options.stacks === true;
  const frame = halvesFrame(width, height, scale);
  const asked = seats.find((half) => half.seat === acting) ?? (seats[0] as HalfViews);
  const target = touch(scale, MIN_TARGET);
  const avatarOf = options.avatars ?? null;

  const slots: CardSlot[] = [];
  const marks: CombatMark[] = [];
  const folds: FoldPlace[] = [];
  const folding = (into: FoldPlace[], size: { w: number; h: number }): RowFolding => ({ keep: options.keep, pile: size, folds: into, target, stacks });
  const specOf = (size: { w: number; h: number }, of: number, rowH: number): AvatarSpec | null => (avatarOf ? { of: avatarOf, unit: of, card: size, rowH, s: scale } : null);

  // The shared row.
  const { views, piles } = asked;
  const second = [...SECOND_DECKS, ...SECOND_DISCARDS].filter((id) => piles[id] != null).length;
  const across = 2 + Math.min(2, second) + (piles.victory ? 1 : 0);
  const top = sharedCard(width - options.dock, scale, across, stacks ? stackedDepth(views.staging.entries, avatarOf ?? undefined) : deepestUnder(views.staging.entries, avatarOf ?? undefined));
  const leftW = Math.round(top.w * LEFT);
  const pile = { w: Math.floor((leftW - gap) / 2), h: Math.round(Math.floor((leftW - gap) / 2) * ASPECT) };
  const topUnit = unitOf(top.w, scale, options.portraitFactor);
  const topBands = avatarOf ? bandHeights(topUnit, top, { staging: Math.max(pile.h, Math.round(leftW / ASPECT)), engaged: pile.h, play: pile.h }) : null;
  const rowTop = avatarOf && topBands && !holdsCard(views.staging.entries, avatarOf) ? topBands.staging : top.h;
  // The row's cards stand a gutter under the top bar, and a taller row's room goes above and below them.
  const rowY = gutter + Math.max(0, Math.round((frame.row - gutter - rowTop - 2 * peek - gap) / 2));
  const middle = (h: number) => rowY + Math.round((rowTop - h) / 2);
  const questStage: Rect = { x: gutter, y: middle(Math.round(leftW / ASPECT)), w: leftW, h: Math.round(leftW / ASPECT) };
  const two = views.secondActiveLocation.entries.length > 0;
  const place = two ? pile : top;
  const activeLocation: Rect = { x: gutter + leftW + gutter, y: middle(place.h), w: place.w, h: place.h };
  const secondActiveLocation: Rect = { x: activeLocation.x + (two ? place.w + gap : 0), y: activeLocation.y, w: two ? place.w : 0, h: two ? place.h : 0 };
  const pileAt = (x: number): Rect => ({ x, y: middle(pile.h), w: pile.w, h: pile.h });
  const right = width - options.dock - gutter;
  const victoryW = piles.victory ? pile.w + Math.round(pile.h * VICTORY_FAN) + gap : 0;
  const encounterX = right - victoryW - 2 * pile.w - gap;
  const secondX = encounterX - 2 * (pile.w + gap) - gap;
  const stagingEnd = (second > 0 ? secondX : encounterX) - 2 * gap;
  const topSpec = specOf(top, topUnit, rowTop);
  // The active location stands apart from staging, as it has a column of its own on the table of one: the break is a gutter and up to BREAK more, taken from what three cards in staging leave over.
  // It is one gutter where they leave nothing (two active locations on an iPad's widths), and where the wider break would fold more cards of the row or draw one smaller.
  const locationEnd = activeLocation.x + (two ? 2 * place.w + gap : place.w) + gutter;
  const stagingFrom = (x: number): Rect => ({ x, y: rowY, w: Math.max(top.w, stagingEnd - x), h: rowTop });
  const spareAcross = Math.max(0, Math.min(BREAK * gutter, stagingEnd - locationEnd - (ACROSS_STAGING * top.w + (ACROSS_STAGING - 1) * gap)));
  const planned = (area: Rect) => {
    const out: CardSlot[] = [];
    const into: FoldPlace[] = [];
    placeRow(views.staging.entries, "staging", area, top, out, m, folding(into, pile), null, topSpec);
    return { folded: into[0]?.cards.length ?? 0, widths: new Map(out.filter((slot) => slot.kind === "card").map((slot) => [slot.id, slot.w])) };
  };
  const costs = (): boolean => {
    const plain = planned(stagingFrom(locationEnd));
    const wide = planned(stagingFrom(locationEnd + spareAcross));
    return wide.folded > plain.folded || [...wide.widths].some(([id, w]) => w < (plain.widths.get(id) ?? 0));
  };
  const staging = stagingFrom(locationEnd + (spareAcross === 0 || costs() ? 0 : spareAcross));

  // The halves: one card, and each row as deep as the deeper of the two, so the rows of the two halves stand level.
  const extra = Math.max(...seats.map((half) => heldRoom({ ...half.views, staging: { ...half.views.staging, entries: [] } }, m, stacks)));
  const card = halfCard(frame.halves[0], scale, bottom, extra);
  const side = sideColumn(card.w, m);
  const unit = unitOf(card.w, scale, options.portraitFactor);
  const bands = avatarOf ? bandHeights(unit, card, { staging: side.pile.h, engaged: side.pile.h, play: side.pile.h }) : null;
  const rowOf = (zone: "engaged" | "play"): number => (avatarOf && bands && seats.every((half) => !holdsCard(half.views[zone].entries, avatarOf)) ? bands[zone] : card.h);
  const rowEngaged = rowOf("engaged");
  const rowPlay = rowOf("play");
  const engagedH = rowEngaged + peek * Math.max(1, ...seats.map((half) => deepestUnder(half.views.engaged.entries, avatarOf ?? undefined)));
  const oneRow = rowPlay + 2 * peek;
  const shown = Math.max(m.handMin, Math.round(card.h * HAND_SHOW));
  const restY = height - bottom - shown;
  const spare = Math.max(0, restY - gap - (frame.row + gutter + engagedH + gap + oneRow));
  const innerW = frame.halves[0].w - 3 * gutter - side.w;
  const playSpec = specOf(card, unit, rowPlay);
  const plans = seats.map((half) => {
    const entries = half.views.play.entries;
    const avatars = playSpec ? avatarPlayPlan(entries, innerW, playSpec, oneRow, oneRow + spare, m) : null;
    return { avatars, cards: avatars ? null : playPlan(entries, innerW, card, oneRow, oneRow + spare, m) };
  });
  // The deck and the discard pile stand one over the other beside the play area, under the room for Sphere totals; the area is at least as deep as they are.
  // Where that band is short they are smaller.
  const stackH = Math.min(side.pile.h, Math.floor((oneRow + spare - (2 * WORD + TALLY) * scale - gap) / 2));
  const stack = stackH === side.pile.h ? side.pile : { w: Math.round(stackH / ASPECT), h: stackH };
  const pilesH = 2 * stack.h + (2 * WORD + TALLY) * scale + gap;
  const playH = Math.max(...plans.map((plan) => (plan.avatars ?? plan.cards)?.h ?? oneRow), Math.min(oneRow + spare, pilesH));
  const grow = downGaps(spare, card.h, scale, playH - oneRow);
  const engagedY = frame.row + gutter + grow.top;
  const playY = engagedY + engagedH + gap + grow.stagingEngaged + grow.engagedPlay;
  const ground = grow.playHand - DOWN.playHand.cap * card.h - SLACK * scale;
  const handY = restY - Math.min(Math.max(0, ground), Math.max(0, card.h - shown));

  const places = seats.map((half, at): HalfPlace => {
    const box = frame.halves[at] as Rect;
    const x = box.x + gutter;
    const inner = x + side.w + gutter;
    const deck: Rect = { x: x + Math.round((side.w - stack.w) / 2), y: playY + TALLY * scale, ...stack };
    return {
      seat: half.seat,
      acting: half.seat === acting,
      box,
      dial: { x, y: engagedY, w: side.w, h: engagedH },
      zones: { engaged: { x: inner, y: engagedY, w: innerW, h: engagedH }, play: { x: inner, y: playY, w: innerW, h: playH }, hand: { x, y: handY, w: box.w - 2 * gutter, h: height - handY } },
      piles: { deck, discard: { ...deck, y: deck.y + deck.h + WORD * scale + gap } },
      empty: half.views.engaged.entries.length === 0,
    };
  });
  const own = places.find((half) => half.acting) ?? (places[0] as HalfPlace);

  placeStage(views, questStage, { h: rowTop }, slots, peek);
  placeLocations(views, { activeLocation, secondActiveLocation }, { of: avatarOf, unit: topUnit, scale, band: place.h, counted: true }, slots, peek);
  placeRow(views.staging.entries, "staging", staging, top, slots, m, folding(folds, pile), null, topSpec);
  const encounterDeck = pileAt(encounterX);
  const encounterDiscard = pileAt(encounterX + pile.w + gap);
  const pileRects: TablePiles<Rect> = { ...own.piles, encounterDeck, encounterDiscard, ...secondPlaces(piles, { deck: pileAt(secondX), discard: pileAt(secondX + pile.w + gap), victory: pileAt(right - pile.w) }) };
  slots.push(pileSlot(piles.encounterDeck, encounterDeck, undefined), pileSlot(piles.encounterDiscard, encounterDiscard, undefined), ...secondSlots(piles, pileRects));

  seats.forEach((half, at) => {
    const { zones, piles: at2, acting: isActing } = places[at] as HalfPlace;
    const plan = plans[at];
    const mine: CardSlot[] = [];
    const mineFolds: FoldPlace[] = [];
    placeEngaged(half.views.engaged.entries, zones.engaged, card, mine, marks, options.preview?.enemyId ?? null, m, folding(mineFolds, side.pile), options.attacker ?? null, null, specOf(card, unit, rowEngaged));
    if (plan?.avatars) placeAvatarPlay(plan.avatars, zones.play, mine, m);
    else if (plan?.cards) placePlay(plan.cards, zones.play, mine, m);
    mine.push(...attachedSlots(half.piles.deck, at2.deck, peek));
    for (const id of ["deck", "discard"] as const) mine.push(pileSlot(half.piles[id], at2[id], half.deckTop, half.deckShown));
    placeHand(half.views.hand.entries, zones.hand, card, mine, { raised: isActing ? (options.raised ?? null) : null, foot: height - bottom - gap, gap, scale });
    // A pile's id names its seat, so it is the same pile whoever is asked (store/pile-ids.ts).
    slots.push(...mine.map((slot) => ({ ...slot, ...(slot.kind === "pile" ? { id: seatPile(slot.id, half.seat) } : {}), seat: half.seat, ...(isActing ? {} : { other: true as const }) })));
    folds.push(...mineFolds.map((fold) => ({ ...fold, id: seatPile(fold.id, half.seat) })));
  });

  // The cards a Sailing test looked at lie across both halves, since the shared row is short (look-strip.ts).
  const whole = { x: gutter, w: width - 2 * gutter };
  const strips = [...(options.lookLeavesStaging === true ? [] : [staging]), { ...whole, y: own.zones.engaged.y }, { ...whole, y: own.zones.play.y }];
  slots.push(...lookSlots(options.look, strips, card, gap, target));

  const banded = slots.map((slot) => (slot.kind === "attachment" ? { ...slot, bandPeek: peek * (slot.strip ?? 1), bandFloor: slot.seat == null ? frame.row : handY } : slot));
  return {
    width,
    height,
    card,
    zones: { questStage, staging, activeLocation, secondActiveLocation, ...own.zones },
    piles: pileRects,
    folds,
    slots: withTokenRoom(banded, scale),
    marks,
    attacker: options.attacker ?? null,
    scale,
    ...(!avatarOf && (folds.length > 0 || plans.some((plan) => plan.cards?.crowded === true)) ? { crowded: true as const } : {}),
    halves: places,
  };
}
