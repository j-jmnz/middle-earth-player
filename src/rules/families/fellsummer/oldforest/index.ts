// The rules only Secrets of the Old Forest (secrets-of-the-old-forest) needs: its verbs (src/catalog/families/fellsummer/oldforest.ts, verbs.ts). Its locations that are also enemies are marked on the printed card (printed.ts); the core calls their damage (damage.ts), their two pick pools (pool.ts)
// and the text a card gains from its attachments (gained.ts) directly, each inert without the mark or the marker.
import { oldforestPickMatches } from "./pool.ts";
import type { FellPart } from "../compose.ts";
import { run } from "./verbs.ts";

export const part: FellPart = {
  pick: oldforestPickMatches, verbs: ["OldforestEnemyLocations", "OldforestGainsAttachedText", "OldforestAttachExplored", "OldforestHoldAlly", "OldforestReturnAllies", "OldforestActiveAttacks"], run };
