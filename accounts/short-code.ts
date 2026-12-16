// A table's short code (docs/architecture.md, Online session, The short code; Accounts, Online tables): six characters from an alphabet with no look-alike pair, so a player can say it and type it. The account server makes it when an
// open room's row is first written, keeps it unique among the rows that are open, and frees it when the room's second seat is taken or the room closes (store-rooms.ts). The app writes the same alphabet and reading
// (src/campaign/online/protocol/short-code.ts), for this server imports nothing from `src/`; scripts/rooms/short-code-contract.test.ts holds the two equal.
export const SHORT_CODE_ALPHABET = "234679ACDEFGHJKMNPQRTWXY";
export const SHORT_CODE_LENGTH = 6;

/** A random short code. A byte below the largest multiple of the alphabet's size picks a character, so every character is as likely as another. */
export function makeShortCode(random: (length: number) => Uint8Array = (length) => crypto.getRandomValues(new Uint8Array(length))): string {
  const size = SHORT_CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let code = "";
  while (code.length < SHORT_CODE_LENGTH) {
    for (const byte of random(SHORT_CODE_LENGTH * 2)) {
      if (byte < limit && code.length < SHORT_CODE_LENGTH) code += SHORT_CODE_ALPHABET[byte % size];
    }
  }
  return code;
}

/** The characters a player may type between the groups, or around the code. */
const IGNORED = /[\s.\-_·•–—|]/g;

/** The short code in `value` in its stored form, or null when it is not one: any letter case, with or without a separator. */
export function readShortCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const code = value.replace(IGNORED, "").toUpperCase();
  if (code.length !== SHORT_CODE_LENGTH) return null;
  for (const character of code) if (!SHORT_CODE_ALPHABET.includes(character)) return null;
  return code;
}
