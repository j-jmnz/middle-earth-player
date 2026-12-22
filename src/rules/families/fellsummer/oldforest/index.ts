// The rules only Secrets of the Old Forest (secrets-of-the-old-forest) needs: its verbs (src/catalog/families/fellsummer/oldforest.ts) and its hooks. fellsummer/index.ts composes this part into the family (compose.ts); a hook is a field of `part` with the type the family manifest gives it
// (interpret/family-manifest.ts), and returns null or the same state for what is not this scenario's. Name the rule ids a hook implements.
import type { FellPart } from "../compose.ts";

export const part: FellPart = { verbs: [], run: () => null };
