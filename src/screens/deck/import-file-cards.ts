import { inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cards, packs } from "../../catalog/schema";
import type { FileCard } from "./import-file";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// The types a RingsDB deck file lists (export-text.ts, SECTIONS).
const PLAYER_TYPES = ["hero", "ally", "attachment", "event", "player-side-quest", "player-objective", "contract", "treasure"];

// Here, not in store.ts beside deckFaces: store.ts has a web variant (store.canvaskit.ts) that must re-export every name it has.
/** Every player card the catalog holds, with the names of the packs that print it, for the deck file reader (import-file.ts). Read once per import. */
export function deckFileCards<TRun>(catalog: Db<TRun>): FileCard[] {
  const packNames = new Map(
    catalog
      .select({ code: packs.code, name: packs.name })
      .from(packs)
      .all()
      .map((row) => [row.code, row.name]),
  );
  return catalog
    .select({ code: cards.code, name: cards.name, typeCode: cards.typeCode, packCodes: cards.packCodes })
    .from(cards)
    .where(inArray(cards.typeCode, PLAYER_TYPES))
    .all()
    .map((row) => ({ code: row.code, name: row.name, typeCode: row.typeCode, packNames: row.packCodes.flatMap((pack) => packNames.get(pack) ?? []) }));
}
