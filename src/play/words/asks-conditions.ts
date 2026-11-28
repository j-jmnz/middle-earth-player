import type { Amount } from "../../catalog/boundary.ts";
import type { Ask } from "./asks.ts";

// The conditions the scenarios' asks files (asks/<scenario>.ts) share, written once: a caution's `when` for a pick that loses the game (docs/design-system-table.md, Choice tray).
export type When = NonNullable<Ask["caution"]>["when"];

/** The picked character carries The One Ring: its loss from play loses the game (mec113.the-one-ring). */
export const CARRIES_RING: When = { kind: "matches", card: "picked", pick: { type: "character", control: "any", hasAttachment: { names: ["The One Ring"] } } };

/** The picked character (or `of`, the card that triggered the record) would be destroyed by `damage` more damage: its hit points are less than its damage plus that damage plus 1. */
export const DESTROYED_BY = (damage: number, of: "picked" | "subject" = "picked"): When => ({ kind: "less", left: { stat: "hitPoints", of }, right: { stat: "damage", of, plus: damage + 1 } });

/** The raise takes the player to the elimination level, 99 or more under Dire (mec113.dire), or `level` (50, the ordinary one): `raise` is a number or an amount read now. */
export const ELIMINATED = (raise: number | Amount, level = 99): When =>
  // Threat plus the raise is the level or more: the level less 1, less the threat, is less than the raise.
  (typeof raise === "number" ? { kind: "threat", min: level - raise } : { kind: "less", left: { threat: "actor", times: -1, plus: level - 1 }, right: raise }) as When;

/** The picked character carries The One Ring and would be destroyed by `damage` more damage. */
export const RING_DESTROYED_BY = (damage: number): When => ({ kind: "all", conditions: [CARRIES_RING, DESTROYED_BY(damage)] }) as When;

/**
 * The caution of a raise that reaches every player's threat: `reaches(seat)` says the raise takes that seat to the elimination level (the condition `seatThreat`, with `plus` for a raise read now).
 * The words name the players it eliminates (Player 1, Player 2, both); a solo game, or the player who chooses alone, reads "you". The two-seat words are short on purpose: at 667 x 375 the armed caution has three lines, and the web build says "Click" for "Tap" (ui/web/click-words.ts).
 */
export const ELIMINATES_SEATS = (reaches: (seat: number) => When): NonNullable<Ask["caution"]> => ({
  when: { kind: "any", conditions: [reaches(0), reaches(1)] } as When,
  text: [
    { when: { kind: "all", conditions: [{ kind: "not", condition: { kind: "otherPlayer" } }, reaches(0)] } as When, text: "Tap again: this takes your threat to 50 and eliminates you. If you are the last player, the game is lost" },
    { when: { kind: "all", conditions: [reaches(0), reaches(1)] } as When, text: "Tap again: Player 1 and Player 2 reach 50 and are eliminated. The game is lost" },
    { when: reaches(0), text: "Tap again: Player 1 reaches 50 and is eliminated. The game is lost if no player is left" },
    { text: "Tap again: Player 2 reaches 50 and is eliminated. The game is lost if no player is left" },
  ],
});

/** "The active location's Threat" (Messenger from Mordor): 0 with no active location. */
export const ACTIVE_THREAT: Amount = { stat: "threat", of: "activeLocation" };

/** There is no active location, so a raise of its Threat is 0. */
export const NO_ACTIVE_LOCATION: When = { kind: "not", condition: { kind: "canPick", pick: { type: "location", control: "any", active: true } } };

const ALONE: When = { kind: "not", condition: { kind: "otherPlayer" } };

/** Some living player's elimination level is reached by a raise of `raise` (a number, or an amount read now), whichever seat it is: one `raiseEliminates` for each seat 0 to 3, read for the condition and for `{eliminated}` (words/asks-held.ts). */
export const ANY_SEAT_ELIMINATED = (raise: number | Amount): When => ({ kind: "any", conditions: [0, 1, 2, 3].map((seat) => ({ kind: "raiseEliminates" as const, seat, raise })) }) as When;

/** The caution of a raise that can eliminate any player (the one asked, or every player): the solo words say "you", the others name `{eliminated}`. */
export const ELIMINATES_ANY = (when: When): NonNullable<Ask["caution"]> => ({
  when,
  text: [{ when: ALONE, text: "Tap again: you are eliminated and the game is lost" }, { text: "Tap again: this eliminates {eliminated}. If no player is left, the game is lost" }],
});

/** The caution of a raise that can eliminate only the player who is asked: the solo words say "you", the two-handed words name `{owner}`. */
export const ELIMINATES_OWNER = (when: When): NonNullable<Ask["caution"]> => ({
  when,
  text: [{ when: ALONE, text: "Tap again: you are eliminated and the game is lost" }, { text: "Tap again: {owner} is eliminated. If no player is left, the game is lost" }],
});
