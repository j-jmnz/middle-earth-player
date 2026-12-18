// `Ingest`: the RPC entrypoint the account server and the room server call through a service binding, as `BOT` is bound in accounts/wrangler.toml. It takes rows and stores them verified, keeps the end
// of each dealt online game the room server tells (online.ts), and gives the owner's statistics page its read (owner-read.ts). No public route reaches it: a Worker's fetch handler is a separate surface, and a service binding to this class calls these methods only. The work is `ingestRows`, so a test calls it with no
// Workers runtime.
// The module is declared by discord/workers.d.ts, a project-wide declaration (the bot is the other Worker with an RPC class).
import { WorkerEntrypoint } from "cloudflare:workers";

import type { Env } from "./env.ts";
import { MAX_BATCH } from "./limits.ts";
import { recordOnline } from "./online.ts";
import { ownerStats } from "./owner-read.ts";
import type { OwnerStats } from "./owner-types.ts";
import { readRow } from "./report-schema.ts";
import { storeRow } from "./store.ts";

export interface IngestOutcome {
  stored: number;
  /** An unverified row a verified one replaced. */
  replaced: number;
  /** A row whose hash the database held. */
  ignored: number;
  /** A row that failed the check. A call over MAX_BATCH rows stores none and rejects every row. */
  rejected: number;
}

/** Checks and stores the rows. `verified` is whether the path vouches for them (an online save, the multiplayer server; `POST /report` says false). */
export async function ingestRows(env: Env, rows: readonly unknown[], verified: boolean, now: number): Promise<IngestOutcome> {
  const outcome: IngestOutcome = { stored: 0, replaced: 0, ignored: 0, rejected: 0 };
  if (!Array.isArray(rows) || rows.length > MAX_BATCH) return { ...outcome, rejected: Array.isArray(rows) ? rows.length : 1 };
  for (const value of rows) {
    const row = readRow(value, now);
    if (!row) {
      outcome.rejected += 1;
      continue;
    }
    const result = await storeRow(env.DB, row, verified);
    outcome[result] += 1;
  }
  return outcome;
}

export class Ingest extends WorkerEntrypoint<Env> {
  /** Stores each row as verified: a row read from an online save, or one the multiplayer server finished. */
  ingest(rows: unknown[]): Promise<IngestOutcome> {
    return ingestRows(this.env, rows, true, Date.now());
  }

  /** Keeps how one dealt online game ended (online.ts): only the room server calls it, once for each game (rooms/ends.ts). */
  recordOnline(end: unknown): Promise<{ stored: boolean }> {
    return recordOnline(this.env.DB, end, Date.now());
  }

  /** The owner's statistics (owner-read.ts): only the account server calls it, after it checked the owner's Discord sign-in (accounts/routes-owner.ts). */
  ownerStats(): Promise<OwnerStats> {
    return ownerStats(this.env.DB, Date.now());
  }
}
