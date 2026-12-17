// The room's random values, made in the Worker and passed in as input so the pure room draws none: a room code of 128 random bits as base64url (the account server's shape, accounts/room-code.ts) and a seed.
function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export const newRoomCode = (): string => base64url(crypto.getRandomValues(new Uint8Array(16)));
/** A seed for the engine: an unsigned 32-bit number (`src/rules/core/seed.ts`). */
export const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
