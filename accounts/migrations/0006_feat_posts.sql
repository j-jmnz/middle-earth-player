-- The live posts of an account's feats in the project's Discord server (docs/architecture.md, Accounts): one row for each feat or printed achievement the player posted, where the bot's message is, so a second post of the
-- same feat replaces the first and the player can remove it. `item_id` is a feat's id or a printed achievement's id. The row holds no card, no name and no Discord id (the account's Discord identity is in `identities`).
-- It goes with the account.
CREATE TABLE feat_posts (
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  posted_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, item_id)
) WITHOUT ROWID;
