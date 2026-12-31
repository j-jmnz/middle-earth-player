// The peek (docs/design-system-table.md; phase 26): in two-handed play the player taps the dial of the seat that is not shown to see
// that seat's whole area (hand, play area, engaged enemies, deck and discard pile). Both hands are one player's, so this hides
// nothing (docs/brief.md, Table). Pure, and not engine state: the store keeps a UI-only `viewedSeat` (store.ts) that is never in the
// save, and who acts never changes by a peek. Whatever picks, pays or sends reads `actingSeat` (selectors.ts); only what is drawn
// reads `shownSeat`.
import type { ScenarioState } from "../../rules/core/state.ts";

import { actingSeat, shownSeat } from "./selectors.ts";
import { BREE_SEAT_NAME, homeSeat, isAllySeat, seatInText, seatName, seatOwns } from "../words/seat.ts";
import type { TableHighlight } from "../canvas/table-canvas-types.ts";

/**
 * The seat a peek at `seat` shows: null for no seat, a seat outside the game, the acting seat (the table shows it already, so
 * a peek at it is the way back) and a solo game, which has one dial and no peek. At an online table `home` is the player's own seat: it takes the acting seat's place, so a peek is always at the other player.
 */
export function peekSeat(game: ScenarioState, seat: number | null, home?: number | null): number | null {
  if (seat == null || game.seatCount < 2 || seat < 0 || seat >= game.seatCount) return null;
  return seat === (home != null ? homeSeat(game, home) : actingSeat(game)) ? null : seat;
}

/**
 * Whether the hand of the shown `seat` is left undrawn: at an online table (`mySeat` set) the other player's hand is hidden, unless the table's Open hands option is on. Then a peek at their area shows the hand face up, to read only
 * (a peek picks nothing and drags nothing). A spectator has no hand of their own: both are hidden unless Open hands is on. Local play has no `mySeat`, so it hides nothing.
 */
export const handHidden = (mySeat: number | null, seat: number, openHands: boolean, spectating = false): boolean => (spectating ? !openHands : mySeat != null && mySeat !== seat && !openHands);

/** What a tap on a seat's dial does: it opens that seat's threat panel (the seat is shown), or peeks (`seat` null is the way back). */
export type DialTap = { kind: "panel" } | { kind: "peek"; seat: number | null };

export function dialTap(game: ScenarioState, viewed: number | null, tapped: number, home?: number | null): DialTap {
  if (game.seatCount < 2 || tapped === shownSeat(game, viewed, home)) return { kind: "panel" };
  return { kind: "peek", seat: peekSeat(game, tapped, home) };
}

// "both" is the seat asked while the player looks at it, which only an online table reaches: in local play the table already draws the seat that acts.
export type DialRole = "acting" | "viewing" | "both" | null;
export const isActing = (role: DialRole): boolean => role === "acting" || role === "both";
export const isViewing = (role: DialRole): boolean => role === "viewing" || role === "both";

/**
 * The seat that wears the acting mark: the one the engine asks, at every table. At an online table that is often not the player's own seat, which stands in the acting seat's place for what is drawn (`peekSeat`).
 * Null once the game is over (the online turn mark lights nobody then either) and for a seat that is out.
 */
export function askedSeat(game: ScenarioState): number | null {
  if (game.lost || game.stageCleared) return null;
  const seat = actingSeat(game);
  return game.seats[seat]?.eliminated === true ? null : seat;
}

/**
 * How a dial reads with two seats or more: the seat `asked` is "acting" (the gold ring and pill), the seat peeked at is "viewing" (a bone
 * ring and an eye mark), any other none. `home` is the seat the table draws when nobody peeks: the acting seat, or the player's own at an online table. A dial that is not shown says what a tap does ("Shows Player 2's cards", "Shows Player 2's area" once stage 2B
 * has split the table); the shown one, and a solo dial, keep their own hint (null).
 */
export function seatDial(count: number, home: number, viewed: number | null, seat: number, areas?: boolean, ally?: number, asked: number | null = home): { role: DialRole; hint: string | null } {
  if (count < 2) return { role: null, hint: null };
  const shown = viewed ?? home;
  const acts = seat === asked;
  const looked = seat === viewed && seat !== home;
  const one = acts ? "acting" : looked ? "viewing" : null;
  return { role: acts && looked ? "both" : one, hint: seat === shown ? null : `Shows ${seatOwns(ally != null ? { ally } : {}, seat)} ${areas || ally === seat ? "area" : "cards"}` };
}

/**
 * What a seat's threat dial says: the number first, as it is drawn, then the seat's label and its role ("Threat 20, P1, acting",
 * "Threat 33, P2, viewing"), with "first player" before the role on the seat that holds the token. A solo dial's label is the word itself, so it says "Threat 20".
 */
export function dialSpeech(word: string, value: number, seatLabel: string, role: DialRole, first?: boolean): string {
  return [`${word} ${value}`, seatLabel === word ? "" : seatLabel, first === true ? "first player" : "", isActing(role) ? "acting" : "", isViewing(role) ? "viewing" : ""].filter(Boolean).join(", ");
}

/** How many cards the seat holds in hand. */
export const handSize = (game: ScenarioState, seat: number): number => Object.values(game.cards).filter((card) => card.zone === "hand" && card.controller === seat).length;
/** The label for a hand that is not drawn: "Gimli's hand · 5 cards". */
export const handSizeLine = (name: string, count: number): string => `${name}'s hand \u00B7 ${count} ${count === 1 ? "card" : "cards"}`;

export type PeekWords = { text: string; back: string };

/**
 * The banner over the canvas while peeking, and its way back; null when the table shows the acting seat. At an online table (`home`, the player's seat, and the seats' names) it names the other player and
 * the way back is the player's own area; while the table's Open hands option is on (`openHands`) the banner says so, since the peek then shows their hand.
 */
export function peekWords(game: ScenarioState, viewed: number | null, home?: number | null, names?: readonly string[], openHands?: boolean, spectating?: boolean): PeekWords | null {
  const seat = peekSeat(game, viewed, home);
  if (seat == null) return null;
  if (home != null) {
    const at = homeSeat(game, home);
    const name = isAllySeat(game, seat) ? BREE_SEAT_NAME : (names?.[seat] ?? `Player ${seat + 1}`);
    // Open hands off: the hand is not drawn, so the banner says how many cards it holds. Open hands on: the hand is drawn and the banner says so. The Bree-landers have no hand to speak of.
    const hand = openHands === true ? " \u00B7 Open hands" : ` \u00B7 ${handSizeLine(name, handSize(game, seat))}`;
    const tail = isAllySeat(game, seat) ? "" : hand;
    const back = spectating === true ? `Back to ${seatOrName(game, at, names)}'s area` : "Back to your area";
    return { text: `Viewing ${name}'s area${tail}`, back: at != null && isAllySeat(game, at) ? `Back to the ${BREE_SEAT_NAME}` : back };
  }
  const acting = actingSeat(game);
  const out = game.seats[seat]?.eliminated === true;
  if (out) return { text: `${seatName(game, seat)} is out of the game`, back: `Back to ${seatInText(game, acting)}` };
  const doing = isAllySeat(game, acting) ? `the ${BREE_SEAT_NAME} are acting` : `${seatName(game, acting)} is acting`;
  return { text: `Viewing ${seatInText(game, seat)} \u00B7 ${doing}`, back: `Back to ${seatInText(game, acting)}` };
}

// A seat at an online table by its person's name; the Bree-landers have none.
const seatOrName = (game: ScenarioState, seat: number, names?: readonly string[]): string => (isAllySeat(game, seat) ? `the ${BREE_SEAT_NAME}` : (names?.[seat] ?? `Player ${seat + 1}`));

/** What the canvas marks while peeking: nothing glows, picks nothing and dims nothing (a tap on any card only opens its preview). The canvas also shows no banner beat while peeking (table-canvas.native.tsx). */
export const NO_HIGHLIGHT: TableHighlight = { tappable: new Set(), picked: new Map(), share: null, dimOthers: false, marks: new Map(), muted: new Set(), keep: new Set(), zones: [] };

/** The ids the canvas may lift to drag while peeking: none, so drag-to-play is off. */
export const NO_DRAG: readonly string[] = [];

/** The drop targets of a card being dragged while peeking: none. */
export const NO_TARGETS: readonly never[] = [];

/**
 * The seat the table still looks at after a move came in (store.ts, `adopt`). Local play follows the decision, so a move ends the peek. At an online table the look stays through every move (user request, 2026-12-16):
 * a spectator's always, a player's until they go back, or, with Back to your area on your turn on (`back`), until the decision comes to them (`waited` true before the move, `waits` false after it).
 */
export function keptPeek(at: { online: boolean; spectating: boolean; viewed: number | null; waited: boolean; waits: boolean; back: boolean }): number | null {
  if (!at.online) return null;
  if (at.spectating) return at.viewed;
  return at.back && at.waited && !at.waits ? null : at.viewed;
}
