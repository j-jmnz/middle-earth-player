-- A table's short code (docs/architecture.md, Accounts, Online tables): six characters the host can say, kept only while the room is open (one seat held). The room's second seat or its closing sets it to NULL, so the
-- unique index holds a code once among the open rooms and the code is free for the next table at once. The room's long code stays the room's identity.
ALTER TABLE rooms ADD COLUMN short_code TEXT;
CREATE UNIQUE INDEX rooms_by_short_code ON rooms (short_code) WHERE short_code IS NOT NULL;
