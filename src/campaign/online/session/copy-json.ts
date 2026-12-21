// The stored copy as the device's table holds it (docs/architecture.md, Online session, The stored copy) and the reader that checks it. The copy is a cache of the room's log: a copy that does not read is dropped and
// the table opens from the room. `active.from` has its own field, as a local save keeps it apart from the per-intent write (`src/screens/data/user-schema.ts`). Pure.
import { z } from "zod";

import { parseRebase } from "../../checkpoint.ts";
import { parseActive } from "../../save.ts";
import { BaseSchema, DealSchema, EntrySchema, RoomCodeSchema, SeatSchema, StartingResourcesSchema } from "../protocol/index.ts";

import type { StoredCopy } from "./copy.ts";

/** The most entries a stored copy may hold: the room's own limit (`MAX_LOG_ENTRIES`). */
const MAX_ENTRIES = 5000;

const shape = z.strictObject({
  version: z.literal(1),
  room: RoomCodeSchema,
  seat: SeatSchema,
  deal: DealSchema,
  game: z.strictObject({ scenarioId: z.string().max(64), difficulty: z.string().max(32).nullable(), startingResources: StartingResourcesSchema.optional() }),
  base: BaseSchema.nullable(),
  entries: z.array(EntrySchema).max(MAX_ENTRIES),
  active: z.unknown(),
  from: z.unknown(),
  setFrom: SeatSchema.nullable(),
});

/** The copy as the column holds it: the open game without its rebase, and the rebase beside it. */
export function copyJson(copy: StoredCopy): unknown {
  const { from, ...active } = copy.active;
  return { ...copy, active, from: from ?? null };
}

/** The copy a column holds, or null when it does not read. */
export function parseStoredCopy(value: unknown): StoredCopy | null {
  try {
    const row = shape.parse(value);
    const active = parseActive(row.active);
    if (!active) return null;
    const from = row.from == null ? undefined : (parseRebase(row.from) ?? null);
    if (from === null) return null;
    return { version: 1, room: row.room, seat: row.seat, deal: row.deal, game: row.game, base: row.base, entries: row.entries, active: from ? { ...active, from } : active, setFrom: row.setFrom };
  } catch {
    return null;
  }
}
