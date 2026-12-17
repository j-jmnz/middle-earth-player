-- A ticket may be for watching a table: the same ticket with a third purpose, `watch` (docs/architecture.md, Accounts, Online tables). SQLite cannot change a CHECK, so the table is rebuilt; tickets live 60 seconds, and a
-- ticket that is open now is copied.
CREATE TABLE room_tickets_next (
  ticket_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id),
  purpose TEXT NOT NULL CHECK (purpose IN ('open', 'join', 'watch')),
  room_code TEXT,
  expires_at INTEGER NOT NULL
);
INSERT INTO room_tickets_next (ticket_hash, account_id, purpose, room_code, expires_at) SELECT ticket_hash, account_id, purpose, room_code, expires_at FROM room_tickets;
DROP TABLE room_tickets;
ALTER TABLE room_tickets_next RENAME TO room_tickets;
CREATE INDEX room_tickets_by_account ON room_tickets (account_id);
