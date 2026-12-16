// A table's short code (docs/architecture.md, Online session, The short code): six characters from an alphabet with no look-alike pair, shown as two groups of three ("K7M · 2QD"), so a player can say it and type it. The
// long room code stays the link's code and the room's identity; the account server keeps the short one beside the open room and resolves it (accounts/short-code.ts writes the same alphabet, for that server imports
// nothing from `src/`; scripts/rooms/short-code-contract.test.ts holds the two equal). Pure.

/** The characters of a short code: digits and capitals with no 0/O, 1/I/L, 5/S, 8/B, 2/Z or U/V pair,. */
export const SHORT_CODE_ALPHABET = "234679ACDEFGHJKMNPQRTWXY";

/** How many characters a short code has, and how many a group shows. */
export const SHORT_CODE_LENGTH = 6;
export const SHORT_CODE_GROUP = 3;

/** The separator of the two groups the player sees. */
export const SHORT_CODE_SEPARATOR = " · ";

// What a player may type between the groups, or around the code: spaces, dots, dashes, underscores, the middle dot and bullets.
const IGNORED = /[\s.\-_·•–—|]/g;

/** The short code in `text` in its stored form (capitals, no separator), or null when it is not one: any letter case, with or without the separator. A character outside the alphabet makes it null. */
export function parseShortCode(text: string): string | null {
  const value = text.replace(IGNORED, "").toUpperCase();
  if (value.length !== SHORT_CODE_LENGTH) return null;
  for (const character of value) if (!SHORT_CODE_ALPHABET.includes(character)) return null;
  return value;
}

export const isShortCode = (value: unknown): value is string => typeof value === "string" && parseShortCode(value) === value;

/** The code as two groups of three, "K7M · 2QD". A value that is no short code is returned as it is. */
export function formatShortCode(code: string): string {
  return isShortCode(code) ? `${code.slice(0, SHORT_CODE_GROUP)}${SHORT_CODE_SEPARATOR}${code.slice(SHORT_CODE_GROUP)}` : code;
}
