// Rules: rr.first-player (data/rules/entries.json). Whose choice the open window is, as the sentence over it says it (docs/design-system-table.md, Choice tray): the player's number leads two-handed, nothing leads solo. Pure.
import type { ScenarioState } from "../../rules/core/state.ts";

/** What the table calls the extra seat of Fangs in the Dark (`ScenarioState.ally`, alep.bree-landers-player), in place of "Player N". */
export const BREE_SEAT_NAME = "Bree-landers";
/** The same on a threat dial, where the room is that of "P1". */
export const BREE_DIAL_NAME = "Bree";

type Table = Pick<ScenarioState, "ally">;

export const isAllySeat = (game: Table, seat: number): boolean => game.ally === seat;

/** A seat as a title or a label: "Player 2", or "Bree-landers". */
export const seatName = (game: Table, seat: number): string => (isAllySeat(game, seat) ? BREE_SEAT_NAME : `Player ${seat + 1}`);

/** A seat inside a sentence: "Player 2", or "the Bree-landers". */
export const seatInText = (game: Table, seat: number): string => (isAllySeat(game, seat) ? `the ${BREE_SEAT_NAME}` : seatName(game, seat));

/** A seat as the subject that opens a sentence: "Player 2", or "The Bree-landers". */
export const seatSubject = (game: Table, seat: number): string => (isAllySeat(game, seat) ? `The ${BREE_SEAT_NAME}` : seatName(game, seat));

/** Whose: "Player 2's", or "the Bree-landers'". */
export const seatOwns = (game: Table, seat: number): string => (isAllySeat(game, seat) ? `the ${BREE_SEAT_NAME}'` : `${seatName(game, seat)}'s`);

/** The area an online table's player stands at: their own seat, or the Bree-landers' while that seat is asked and they are the first player, who decides for it (alep.bree-landers-player). */
export function homeSeat(game: Pick<ScenarioState, "ally" | "activeSeat" | "firstPlayer">, home: number): number {
  return game.ally != null && game.activeSeat === game.ally && game.firstPlayer === home ? game.ally : home;
}

/**
 * What leads a decision of the Bree-landers' seat: "For the Bree-landers", and with two people "Player 2 for the Bree-landers", since the first player makes it (alep.bree-landers-player). `decider` is how the table names that player (an online table says "You").
 * `seatCount` counts the extra seat, so three seats are two people.
 */
export function forAlly(game: Pick<ScenarioState, "seatCount" | "firstPlayer">, decider?: string): string {
  return game.seatCount > 2 ? `${decider ?? `Player ${game.firstPlayer + 1}`} for the ${BREE_SEAT_NAME}` : `For the ${BREE_SEAT_NAME}`;
}

/** Two-handed, the sheet says whose decision it is: the first player's for "the first player must either" (rr.first-player), or for the Bree-landers. Empty with one seat. */
export function chooserWords(game: Pick<ScenarioState, "seatCount" | "firstPlayer" | "ally">, seat: number): string {
  if (game.seatCount <= 1) return "";
  return isAllySeat(game, seat) ? ` ${forAlly(game)}.` : ` Player ${seat + 1} chooses.`;
}

/** A sentence that already leads with whose choice it is, so a sheet adds no "Player N chooses." after it. */
export const LED_SENTENCE = /^(Player \d+([:,]| for the )|For the Bree-landers[:,])/;

// The sentences only a game with the Bree-landers' seat says. Game words, so English like the rest of the table's.
export const ALLY_THREAT_TITLE = `The ${BREE_SEAT_NAME}' staging threat`;
/** The window's pass with one person at the table, who also answers for the Bree-landers. */
export const ALLY_SOLO_PASS_NOTE = `The game moves on once you and the ${BREE_SEAT_NAME} pass.`;
/** The Bree-landers' planning turn, over the window in which a player is asked for actions: they have no hand to play from. */
export const ALLY_PLANNING_TITLE = `Actions in the ${BREE_SEAT_NAME}' planning turn`;
export const ALLY_PLANNING_LEAD = `The ${BREE_SEAT_NAME} have no hand. You can play events and use Actions.`;
/** The title and note of the Bree-landers' own planning turn. */
export const ALLY_PLAN_TITLE = "Planning turn";
export const ALLY_PLAN_NOTE = `The ${BREE_SEAT_NAME} have no hand to play from. Actions on their cards can still be used.`;
export const ALLY_NEXT_TURN = `the ${BREE_SEAT_NAME}' planning turn`;

// The seat whose decision the open choice is: the one the window asks (a choice, or the look that precedes one), else the first player.
export function askedSeat(game: ScenarioState): number {
  return game.window?.kind === "choose" || game.window?.kind === "look" ? game.window.seat : game.firstPlayer;
}

// Truly Lost's hand (18075:A:1), The Forest of Great Fear's nemesis (18076:A:1) and The Withered Heath's choices: the choice names its number, the side of the table it happens on and whose it is. Two-handed the sentence leads with the player and says so (`owned`: the sheet adds no "Player N chooses." after it); solo it has no lead.
// `at`: the seat the sentence is about when it is not the one the window asks (the defending player, the player who owns a Response).
// `titled`: a sentence led by the card that asks, with the one colon: "Player 1, Crypt Key: choose ...", solo "Crypt Key: choose ...".
export function seatSays(game: ScenarioState, at?: number): { seat: number; owned: { owned?: true }; say: (text: string) => string; titled: (name: string, text: string) => string } {
  const seat = at ?? askedSeat(game);
  const who = isAllySeat(game, seat) ? forAlly(game) : `Player ${seat + 1}`;
  const lead = game.seatCount > 1 ? `${who}: ` : "";
  return {
    seat,
    owned: game.seatCount > 1 ? { owned: true as const } : {},
    say: (text) => (lead ? `${lead}${text}` : `${text.charAt(0).toUpperCase()}${text.slice(1)}`),
    titled: (name, text) => (game.seatCount > 1 ? `${who}, ${name}: ${text}` : `${name}: ${text}`),
  };
}
