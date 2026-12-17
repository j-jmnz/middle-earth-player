// The peek (docs/design-system-table.md; phase 26): in two-handed play the player taps the dial of the seat that is not shown to see
// that seat's whole area (hand, play area, engaged enemies, deck and discard pile). Both hands are one player's, so this hides
// nothing (docs/brief.md, Table). Pure, and not engine state: the store keeps a UI-only `viewedSeat` (store.ts) that is never in the
// save, and who acts never changes by a peek. Whatever picks, pays or sends reads `actingSeat` (selectors.ts); only what is drawn
// reads `shownSeat`.
import type { ScenarioState } from "../../rules/core/state.ts";

import { actingSeat, shownSeat } from "./selectors.ts";
import type { TableHighlight } from "../canvas/table-canvas-types.ts";

/**
 * The seat a peek at `seat` shows: null for no seat, a seat outside the game, the acting seat (the table shows it already, so
 * a peek at it is the way back) and a solo game, which has one dial and no peek. At an online table `home` is the player's own seat: it takes the acting seat's place, so a peek is always at the other player.
 */
export function peekSeat(game: ScenarioState, seat: number | null, home?: number | null): number | null {
  if (seat == null || game.seatCount < 2 || seat < 0 || seat >= game.seatCount) return null;
  return seat === (home ?? actingSeat(game)) ? null : seat;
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

export type DialRole = "acting" | "viewing" | null;

/**
 * How a dial reads in two-handed play: the acting seat's is "acting" (its label stays accent), the seat peeked at is "viewing" (a bone
 * ring and an eye mark), any other none. A dial that is not shown says what a tap does ("Shows Player 2's cards", "Shows Player 2's area" once stage 2B
 * has split the table); the shown one, and a solo dial, keep their own hint (null).
 */
export function seatDial(count: number, acting: number, viewed: number | null, seat: number, areas?: boolean): { role: DialRole; hint: string | null } {
  if (count < 2) return { role: null, hint: null };
  const shown = viewed ?? acting;
  return { role: seat === acting ? "acting" : seat === viewed ? "viewing" : null, hint: seat === shown ? null : `Shows Player ${seat + 1}'s ${areas ? "area" : "cards"}` };
}

/**
 * What a seat's threat dial says: the number first, as it is drawn, then the seat's label and its role ("Threat 20, P1, acting",
 * "Threat 33, P2, viewing"). A solo dial's label is the word itself, so it says "Threat 20".
 */
export function dialSpeech(word: string, value: number, seatLabel: string, role: DialRole): string {
  return [`${word} ${value}`, seatLabel === word ? "" : seatLabel, role ?? ""].filter(Boolean).join(", ");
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
    const name = names?.[seat] ?? `Player ${seat + 1}`;
    // Open hands off: the hand is not drawn, so the banner says how many cards it holds. Open hands on: the hand is drawn and the banner says so.
    const tail = openHands === true ? " \u00B7 Open hands" : ` \u00B7 ${handSizeLine(name, handSize(game, seat))}`;
    return { text: `Viewing ${name}'s area${tail}`, back: spectating === true ? `Back to ${names?.[home] ?? `Player ${home + 1}`}'s area` : "Back to your area" };
  }
  const acting = actingSeat(game);
  const out = game.seats[seat]?.eliminated === true;
  return { text: out ? `Player ${seat + 1} is out of the game` : `Viewing Player ${seat + 1} · Player ${acting + 1} is acting`, back: `Back to Player ${acting + 1}` };
}

/** What the canvas marks while peeking: nothing glows, picks nothing and dims nothing (a tap on any card only opens its preview). The canvas also shows no banner beat while peeking (table-canvas.native.tsx). */
export const NO_HIGHLIGHT: TableHighlight = { tappable: new Set(), picked: new Map(), share: null, dimOthers: false, marks: new Map(), muted: new Set(), keep: new Set() };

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
