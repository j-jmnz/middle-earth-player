-- The account's copy of the feats the player's devices earned (docs/architecture.md, Accounts). One row for each feat id, with the earliest date any device gave it. A row is only ever added or
-- moved to an earlier date; only the account's deletion removes it. feat_syncs holds the time of the last request that sent rows. Nothing here names a run, a save or a device. The rows go with the account (ON DELETE CASCADE here and in 0006 and 0007), so the account delete of a Worker from before these tables still succeeds after a rollback.
CREATE TABLE feats (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  feat_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, feat_id)
) WITHOUT ROWID;

CREATE TABLE feat_syncs (
  account_id TEXT PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
  synced_at INTEGER NOT NULL
);
