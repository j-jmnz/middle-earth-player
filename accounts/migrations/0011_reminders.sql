-- Remind on Discord (docs/architecture.md, Accounts, Reminders; docs/plans/online-multiplayer.md, 14). `profiles.remind_me` is the player's switch "Let players remind me on Discord": off until the player turns it on (the Decisions
-- send a reminder "only to a player who turned on" the switch). `reminders` holds the time of the last reminder a player sent from a table: one row for each sender and table, so the table is bounded by the tables a player sits at,
-- and the daily run deletes a row after the gap (`REMIND_GAP_MS`). It holds an account id, a room code and a time, no text and no target. A row goes with its sender (accountRows) and with its room.
ALTER TABLE profiles ADD COLUMN remind_me INTEGER NOT NULL DEFAULT 0 CHECK (remind_me IN (0, 1));

CREATE TABLE reminders (
  sender_id TEXT NOT NULL REFERENCES accounts (id),
  room_code TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (sender_id, room_code)
) WITHOUT ROWID;
CREATE INDEX reminders_by_room ON reminders (room_code);
