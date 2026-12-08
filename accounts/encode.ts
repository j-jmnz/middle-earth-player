// Encodings and hashes over Web Crypto, which Workers and Node both have.
const encoder = new TextEncoder();

export function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64url(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
}

async function digest(value: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

/** The SHA-256 of `value` in base64url: the PKCE challenge of a verifier (RFC 7636, S256). */
export async function sha256url(value: string): Promise<string> {
  return base64url(await digest(value));
}

/** The SHA-256 of `value` in hex: what a table stores of a token or a code. */
export async function sha256hex(value: string): Promise<string> {
  return [...(await digest(value))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** `bytes` random bytes in base64url: a token, a code, a state or an id. */
export function randomId(bytes = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function sealKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", await digest(secret), "AES-GCM", false, ["encrypt", "decrypt"]);
}

/** AES-GCM of `text` under a key made from `secret`: the random 12-byte nonce, then the ciphertext, in base64url. */
export async function seal(secret: string, text: string): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await sealKey(secret), encoder.encode(text)));
  const out = new Uint8Array(nonce.length + body.length);
  out.set(nonce);
  out.set(body, nonce.length);
  return base64url(out);
}

/** The text `seal` made, or null when the key is wrong or the bytes were changed. */
export async function unseal(secret: string, sealed: string): Promise<string | null> {
  try {
    const bytes = fromBase64url(sealed);
    const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, await sealKey(secret), bytes.slice(12));
    return new TextDecoder().decode(clear);
  } catch {
    return null;
  }
}

/** The alphabet of a short code: no 0, O, 1, I or L, which look alike. */
export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** A short code of `length` characters from `CODE_ALPHABET`, each drawn without bias. */
export function shortCode(length = 8): string {
  const limit = 256 - (256 % CODE_ALPHABET.length);
  let code = "";
  while (code.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && code.length < length) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  }
  return code;
}

/** The form a claim is hashed in: spaces out, and a short code in capitals (a long claim is case-sensitive base64url). */
export function normalizeClaim(claim: string): string {
  const plain = claim.replace(/\s+/g, "");
  return plain.length <= 16 ? plain.toUpperCase() : plain;
}
