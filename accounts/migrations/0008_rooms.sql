-- The player's public side and the tables of online play (docs/architecture.md, Accounts, Online tables). `profiles` is made on the first read of an account: a random public id (128 bits, never derived from the
-- account id or a provider's id) and, once the player picks one, the display name with its folded key, which is unique. The name is what the player typed to be shown to the other player; the provider's label is never here.
CREATE TABLE profiles (
  account_id TEXT PRIMARY KEY REFERENCES accounts (id),
  public_id TEXT NOT NULL UNIQUE,
  display_name TEXT,
  name_key TEXT UNIQUE,
  -- The time of the last change of the name, not of the first pick: null until the first change.
  name_changed_at INTEGER
);

-- A ticket for one WebSocket of the room server: stored as a hash, bound to the account, a purpose and for `join` one room code, one use, 60 seconds.
CREATE TABLE room_tickets (
  ticket_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id),
  purpose TEXT NOT NULL CHECK (purpose IN ('open', 'join')),
  room_code TEXT,
  expires_at INTEGER NOT NULL
);
CREATE INDEX room_tickets_by_account ON room_tickets (account_id);

-- The table of rooms, written by the room server through `RoomDesk` (accounts/room-desk.ts). Only what the lobby and the Scenarios tab show.
CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('open', 'full', 'playing', 'closed')),
  is_public INTEGER NOT NULL CHECK (is_public IN (0, 1)),
  scenario_id TEXT NOT NULL,
  difficulty TEXT,
  host_connected INTEGER NOT NULL CHECK (host_connected IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX rooms_by_update ON rooms (updated_at);
CREATE INDEX rooms_by_public ON rooms (is_public, state);

-- Seat 0 is the host's, seat 1 the guest's.
CREATE TABLE room_seats (
  room_code TEXT NOT NULL REFERENCES rooms (code),
  seat INTEGER NOT NULL CHECK (seat IN (0, 1)),
  account_id TEXT NOT NULL REFERENCES accounts (id),
  PRIMARY KEY (room_code, seat),
  UNIQUE (room_code, account_id)
);
CREATE INDEX room_seats_by_account ON room_seats (account_id);
