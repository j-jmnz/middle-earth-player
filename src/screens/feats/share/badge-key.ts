// Which of the feats' picture files a share card's badge key names (the key is `ShareFields.badge`). A feat's key is its id. A printed achievement's key is its list's seal,
// and a list with no seal of its own (the Hobbit's, the Lord of the Rings') takes the campaign seal. The plain 384 px picture is used, not the bone-edged one: that one carries
// a halo and a shadow of its own, and the card draws its own shadow.

/** The seal a printed achievement falls back to. */
export const FALLBACK_SEAL = "seal-campaign";

/** The key of the file to draw for a badge, or null when `files` holds none (the card then leaves the badge out). */
export function badgeFileKey(source: "feat" | "printed", key: string, files: Readonly<Record<string, unknown>>): string | null {
  if (key in files) return key;
  if (source === "printed" && FALLBACK_SEAL in files) return FALLBACK_SEAL;
  return null;
}

/** The key of a ground picture. */
export function groundKey<L extends string, S extends string>(look: L, size: S): `${L}-${S}` {
  return `${look}-${size}`;
}
