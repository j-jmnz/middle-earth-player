-- The account's copy of the printed achievements the player completed (docs/architecture.md, Accounts): one row for each printed achievement id with the time the device wrote it. Unlike `feats`, an upload
-- that sends the set REPLACES it, so an untick or an Undo on the player's save leaves the server too; a request that sends none leaves it as it is. Nothing here names a save or a device.
CREATE TABLE printed_ticks (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  printed_id TEXT NOT NULL,
  ticked_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, printed_id)
) WITHOUT ROWID;
