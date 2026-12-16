-- Tell me on Discord when a public table opens (docs/architecture.md, Accounts, Tell me on Discord; docs/plans/online-ux.md, 8). `profiles.tell_open` is the player's switch (off until the player turns it on) and
-- `tell_open_at` the time it was last turned on, which orders the players when more want the message than one table may send. `open_tells` holds one row for each player told about a table: an account id, a room
-- code and a time, no text. The row is the limit (at most three a day for a player, one message for a table); the daily run deletes it after the day, and the player's deletion and the table's go with it.
ALTER TABLE profiles ADD COLUMN tell_open INTEGER NOT NULL DEFAULT 0 CHECK (tell_open IN (0, 1));
ALTER TABLE profiles ADD COLUMN tell_open_at INTEGER;

CREATE TABLE open_tells (
  account_id TEXT NOT NULL REFERENCES accounts (id),
  room_code TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, room_code)
) WITHOUT ROWID;
CREATE INDEX open_tells_by_time ON open_tells (sent_at);
