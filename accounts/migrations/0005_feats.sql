-- The account's copy of the feats the player's devices earned (docs/architecture.md, Accounts). One row for each feat id, with the earliest date any device gave it. A row is only ever added or
-- moved to an earlier date; only the account's deletion removes it. feat_syncs holds the time of the last request that sent rows. Nothing here names a run, a save or a device.
CREATE TABLE feats (
  account_id TEXT NOT NULL REFERENCES accounts (id),
  feat_id TEXT NOT NULL,
  earned_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, feat_id)
) WITHOUT ROWID;

CREATE TABLE feat_syncs (
  account_id TEXT PRIMARY KEY REFERENCES accounts (id),
  synced_at INTEGER NOT NULL
);
