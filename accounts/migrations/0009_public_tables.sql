-- Public tables, the Discord post of an open table and Block (docs/architecture.md, Accounts, Public tables). A room's row now holds what one row of the public list shows: the host's heroes and starting threat (card codes
-- and a number, from the deck face the host sent), the table options, the engine version of the room's stamp, whether the bot posts the table, and where its post is. No deck, no card and no chat is in it.
ALTER TABLE rooms ADD COLUMN heroes TEXT NOT NULL DEFAULT '[]';
ALTER TABLE rooms ADD COLUMN threat INTEGER;
ALTER TABLE rooms ADD COLUMN open_hands INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN spectators INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN engine INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN announce INTEGER NOT NULL DEFAULT 0;
-- `post_state` is 0 before the bot posted, 1 while the post stands and 2 after it was removed: a table is posted once, so a table that fills and frees a seat again makes no second post.
ALTER TABLE rooms ADD COLUMN post_state INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN post_channel_id TEXT;
ALTER TABLE rooms ADD COLUMN post_message_id TEXT;

-- One row for each player a player blocked. A block names two accounts and nothing else; the blocked player is never told. Both sides go with an account (accountRows).
CREATE TABLE blocks (
  blocker_id TEXT NOT NULL REFERENCES accounts (id),
  blocked_id TEXT NOT NULL REFERENCES accounts (id),
  blocked_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
) WITHOUT ROWID;
CREATE INDEX blocks_by_blocked ON blocks (blocked_id);
