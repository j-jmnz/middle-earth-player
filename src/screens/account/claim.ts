// The claim a finished sign-in hands back (accounts/routes-signin.ts): a long code in the address the browser returns to, or a short code on the desktop page that the player types.
// Pure, so a test reads both. The address is read with a pattern, not `URL`, since the phone's `URL` cannot read the app's own scheme.

/** The claim in an address (`https://…/settings/saves?claim=…` or `middleearthplayer://settings/saves?claim=…`) or in a search string, or null. */
export function claimFromAddress(address: string): string | null {
  const found = /[?&]claim=([A-Za-z0-9_-]{1,128})(?:&|#|$)/.exec(address);
  return found?.[1] ?? null;
}

/** What the player typed: spaces and line breaks out. The server reads a short code in any case, so nothing else changes. */
export const typedClaim = (text: string): string => text.replace(/\s+/g, "");
