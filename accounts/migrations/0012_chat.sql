-- Table chat, reports and bans (docs/architecture.md, Accounts, Chat reports and bans; docs/online-chat-duties.md). `profiles.chat_rules_at` is the time the player accepted the chat rules: null until they did, and
-- no message is passed before. `chat_reports` holds one report of a player: the room's own lines (the picked ones with up to twenty before), the two public ids, the reason and the table's code. The daily run deletes a
-- report after `CHAT_REPORT_KEEP_MS`; deleting the reporter's account deletes the reports it filed, and the account of the reported player is cut from a report that stays. `bans` holds a ban as a keyed hash of the
-- provider and the provider's id (`BAN_KEY`), one row for each identity of the banned account, so it outlasts the account and a deleted account that signs up again is still refused. The row keeps no name and no id
-- the provider gave. A ban is deleted `BAN_KEEP_MS` after it ended; one with no end stays until a moderator lifts it.
ALTER TABLE profiles ADD COLUMN chat_rules_at INTEGER;

CREATE TABLE chat_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  room_code TEXT NOT NULL,
  reporter_id TEXT REFERENCES accounts (id),
  reported_id TEXT REFERENCES accounts (id),
  reporter_public_id TEXT NOT NULL,
  reported_public_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT,
  lines TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'closed'))
);
CREATE INDEX chat_reports_by_reporter ON chat_reports (reporter_id);
CREATE INDEX chat_reports_by_reported ON chat_reports (reported_id);
CREATE INDEX chat_reports_by_time ON chat_reports (created_at);

CREATE TABLE bans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key_hash TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('chat', 'play')),
  reason TEXT NOT NULL,
  text TEXT NOT NULL,
  until INTEGER,
  created_at INTEGER NOT NULL,
  report_id INTEGER
);
CREATE INDEX bans_by_key ON bans (key_hash);
