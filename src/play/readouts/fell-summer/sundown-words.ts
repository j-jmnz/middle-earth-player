// Rules: rr.forced, alep.wolf-deck, alep.errata.307101 (data/rules/entries.json); ledger lines 307063:A:3, 307065:A:1, 307065:A:2, 307065:B:1, 307066:A:1, 307099:B:2, 307102:B:1 (docs/scenarios/fell-summer/sundown-on-the-shire.md, Table).
// What the table says of Sundown on the Shire's dials: the Time objective, Packleader's hunt and the reveals from the Wolf deck. The engine decided every number.

export type TimeFace = "morning" | "midday" | "sunset" | "night";

export const TIME_LABEL: Readonly<Record<TimeFace, string>> = { morning: "Morning", midday: "Midday", sunset: "Sunset", night: "Night" };

/** Morning on the dial's disc, which holds five letters. */
export const MORNING_DISC = "Morn";

/** What a screen reader calls the Time dial on a face that counts nothing. */
export const TIME_NAME = "Time of day:";

/** The tokens at which Midday gives way to Sunset and Sunset flips to Night. */
export const TIME_TOKENS = 3;

/** What the dial's ring is counting toward, on Midday and Sunset. */
export const timeLimitWords = (face: "midday" | "sunset"): string => (face === "midday" ? `At ${TIME_TOKENS} tokens Sunset replaces Midday` : `At ${TIME_TOKENS} tokens Sunset flips to Night`);

/** What a tap on the dial reads. `losing`: Night loses the game on this stage (307099:B:2). */
export function timeNote(face: TimeFace, tokens: number, losing: boolean): string {
  const night = losing ? " If Night is in play, the players lose." : "";
  if (face === "morning") return `Morning: locations in the staging area get -1 Threat. At the end of the round the Fowl effects trigger and the card flips to Midday.${night}`;
  if (face === "midday") return `Midday has ${tokens} of ${TIME_TOKENS} tokens. The end of each round triggers the Fowl effects and places 1. At ${TIME_TOKENS}, Sunset replaces it.${night}`;
  if (face === "sunset") return `Sunset has ${tokens} of ${TIME_TOKENS} tokens. The end of each round places 1; at ${TIME_TOKENS} it flips to Night. Each player also raises threat by 3 or takes a Wolf.${night}`;
  return `Night does not turn. At the end of each round each player raises threat by 2, damages a character for each engaged Wolf, and reveals a Wolf.${night}`;
}

/** The warning one round before Night. */
export const nightNextWords = (losing: boolean): string => (losing ? "The next token brings Night, and the players lose." : "The next token brings Night.");

/** The Hunt dial: what it counts toward. */
export const huntLimitWords = (limit: number): string => `${limit} progress in one quest phase holds Packleader back`;

export function huntNote(placed: number, limit: number, arrived: boolean): string {
  if (arrived) return "Packleader arrived in this quest phase and does not attack at its end.";
  return `${placed} of ${limit} progress placed on the main quest this quest phase. With less at its end, Packleader attacks each player.`;
}

/** The quest readout's words while the quest has not yet placed what holds Packleader back. */
export const huntShort = (need: number): string => `Packleader needs ${need} progress`;

/** The Reveals dial: how long the Wolf deck stands in for the encounter deck. */
export const revealsNote = (stage: boolean): string => `${stage ? "While stage 4 is in play" : "Until the end of the phase"}, a card revealed from the encounter deck comes from the Wolf deck instead. Shadow cards still come from the encounter deck.`;
