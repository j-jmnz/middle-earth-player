// The deck an online seat sends to the room, and the face it shows before the deal (docs/architecture.md, Room server, Seats; docs/brief.md, Screens). The room reads neither: a deck is opaque JSON with a byte limit, the face is
// a few codes and a number. This file is the app's own shape of both, and the check of two faces together. Pure.
import { z } from "zod";

import { onePlayerCodes } from "../../catalog/deck-rules.ts";
import type { Face, Json } from "./protocol/index.ts";
import { isRingBearerCard, loadoutOf, sagaRole, type BriefingSeat } from "../briefing.ts";
import type { World } from "../world.ts";
import { storedMirrorLog } from "../alep-standalone/mirror-log.ts";

const Code = z.string().regex(/^[A-Za-z0-9_-]{1,24}$/);

/** A seat's deck as it goes in the `deck` message: the heroes, the deck and the side deck (one code for each copy), the least number of cards when the deck is under 50, the hero Master Burglar goes on, the Mirror logs, and, for the first seat of a saga, the Ring-bearer slot's pick. */
export const OnlineDeckSchema = z.strictObject({
  heroes: z.array(Code).min(1).max(4),
  deck: z.array(Code).max(300),
  side: z.array(Code).max(300),
  // 0 is a printed list's "no minimum" (src/screens/deck/minimum.ts): `onlineDeckOf` sends 1 for it, and a room dealt before that holds the 0.
  minimum: z.int().min(0).max(60).optional(),
  ringBearer: Code.nullable(),
  // The starting hero the seat attaches Master Burglar to (503071:A:2); absent for none. The room reads none of the deck, so it needs no room field.
  masterBurglar: Code.optional(),
  // The seat's Mirror logs of The Mirror of Galadriel, the boon codes for each Villain objective code, one code for each copy (docs/architecture.md, Protocol). The room reads the key only, to refuse the deal to an older app (`mirror=1`).
  mirrorLog: z.record(Code, z.array(Code).max(60)).optional(),
});
export type OnlineDeck = z.infer<typeof OnlineDeckSchema>;

/** The deck of a briefing seat. A minimum of 0 goes as 1: every deck has a card, so it says the same, and the app of the other player, which may be older, reads no number under 1. */
export const onlineDeckOf = (seat: BriefingSeat, ringBearer: string | null): OnlineDeck => ({
  heroes: [...seat.heroes],
  deck: [...seat.deck],
  side: [...(seat.side ?? [])],
  ...(seat.minimum != null ? { minimum: Math.max(1, seat.minimum) } : {}),
  ringBearer,
  ...(seat.masterBurglar ? { masterBurglar: seat.masterBurglar } : {}),
  ...storedMirrorLog(seat.mirrorLog),
});

/** The briefing seat an online deck stands for. */
export const seatOfOnlineDeck = (deck: OnlineDeck): BriefingSeat => ({ deckId: null, heroes: deck.heroes, deck: deck.deck, side: deck.side, minimum: deck.minimum, ...(deck.masterBurglar ? { masterBurglar: deck.masterBurglar } : {}), ...(deck.mirrorLog ? { mirrorLog: deck.mirrorLog } : {}) });

/** The deck a `deal` carries, or null when it is not one. */
export function parseOnlineDeck(value: unknown): OnlineDeck | null {
  const parsed = OnlineDeckSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * What the seat shows before the deal: the heroes it starts with (the first seat's Ring-bearer slot included), their printed starting threat added up, and the cards of its deck that the other player's deck can rule out (`shared`: the cards only one player may hold, and in a saga the cards with a Ring-bearer's title).
 * `index` is the seat's number: only the first seat has the saga's slot. At a table with Open hands on (`openHands`) it also lists the deck's cards with their copies, in code order, so the other player can read the deck.
 */
export function faceOf(world: World, index: 0 | 1, deck: OnlineDeck, openHands = false): Face {
  const seats: BriefingSeat[] = index === 0 ? [seatOfOnlineDeck(deck)] : [{ deckId: null, heroes: [], deck: [] }, seatOfOnlineDeck(deck)];
  const heroes = [...(loadoutOf({ world, seatCount: index === 0 ? 1 : 2, seats, ringBearer: index === 0 ? deck.ringBearer : null })[index]?.heroes ?? deck.heroes)];
  const threat = heroes.reduce((sum, code) => sum + (world.cards.get(code)?.threat ?? 0), 0);
  const only = onePlayerCodes(world.effects);
  const bearers = ringBearerTitles(world);
  const face: Face = { heroes, threat, shared: [...new Set(deck.deck.filter((code) => only.has(code) || bearers.has(world.cards.get(code)?.name ?? "")))] };
  return openHands ? { ...face, cards: countedCards(deck.deck) } : face;
}

/** The titles of the Ring-bearers where the first seat brings one: no other card of that title is in a deck (loadout.ts, secondFrodo). None where the scenario asks for no Ring-bearer. */
function ringBearerTitles(world: World): ReadonlySet<string> {
  if (sagaRole(world).kind !== "ringBearer") return new Set();
  return new Set([...world.cards.values()].filter((card) => isRingBearerCard(world, card.code)).map((card) => card.name));
}

/** The codes of a deck with their copies, in code order: one order, so the same deck is the same face and does not clear Ready. */
export function countedCards(codes: readonly string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

/** The codes a face names, for the world a waiting room loads so that it can say their names. */
export const codesOfFace = (face: Face): string[] => [...face.heroes, ...face.shared, ...(face.cards ?? []).map(([code]) => code)];

/**
 * The refusal when two seats' faces cannot be dealt together, naming the card, or null (rr.deckbuilding, loadout.ts): no two players use the same hero (one title in play), a card only one player may hold is in one deck only, and no deck holds a card with the title of the other seat's Ring-bearer.
 * Words are the briefing's. The deal's own check (`open`) still runs on the whole decks.
 */
export function crossProblem(mine: Face, other: Face, nameOf: (code: string) => string): string | null {
  const titles = new Map(other.heroes.map((code) => [nameOf(code), code]));
  for (const code of mine.heroes) {
    if (titles.has(nameOf(code))) return `Both of you play ${nameOf(code)}. No two players use the same hero.`;
  }
  for (const [face, heroes] of [[mine, other.heroes], [other, mine.heroes]] as const) {
    const names = new Set(heroes.map(nameOf));
    const second = face.shared.find((code) => names.has(nameOf(code)));
    if (second !== undefined) return `${nameOf(second)} is a starting hero, so no deck can hold another ${nameOf(second)}.`;
  }
  const held = new Set(other.shared);
  for (const code of mine.shared) {
    if (held.has(code)) return `${nameOf(code)} can be in the deck of one player only.`;
  }
  return null;
}

/** A face as the room sent it, as a value the lobby reads (JSON from the room is already checked by the protocol's schema). */
export const jsonOf = (deck: OnlineDeck): Json => deck as unknown as Json;
