// Rules: mec108.time-x, alep.bree-landers-player (data/rules/entries.json); ledger lines 309052:A:3, 309059:A:2. The words of Fangs in the Dark's dial and seat mark.

const counters = (count: number): string => `${count} time counter${count === 1 ? "" : "s"}`;

/** What a tap on the Trail dial reads. */
export const trailNote = (count: number): string => `Follow the Trail has ${counters(count)}. Each refresh phase removes 1. When the last one is removed, the players lose.`;

/** The warning at the last counter. */
export const trailNearWords = "The next time counter removed loses the game.";

/** The warning at 2 counters. */
export const trailTwoWords = "2 time counters left. When the last one is removed, the players lose.";

/** What the Bree-landers' dial says besides the number: whose threat it is, and the loss that hangs on their hero. */
export const BREE_MARK = "The Bree-landers' threat is always the first player's, and an enemy in staging with an engagement cost at or below it engages them. If Wolfsbane Jack leaves play, the players lose.";

/** The warning once Jack is close to destroyed. */
export const jackNearWords = (left: number): string => `Wolfsbane Jack has ${left} hit point${left === 1 ? "" : "s"} left. If he leaves play, the players lose.`;
