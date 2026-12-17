// The public key that checks a desktop update's manifest (updates/desktop-manifest.ts, `verifySignature`): the raw Ed25519 public key, base64. Empty until the owner makes the key
// pair (docs/releasing.md, Updates for installed apps) and commits the public half here; while it is empty the shell makes no update request and says so (`enabled` false).
export const UPDATE_PUBLIC_KEY = "";
