-- A sign-in's state is a sealed value that carries its own expiry, so nothing is stored when a sign-in starts (store-pending.ts). A state is spent when its callback proves a real identity:
-- this row stops the same state from being used twice. The `states` table of 0001 is no longer written; it stays until a later migration drops it, so the Worker one release back still runs.
CREATE TABLE spent_states (
  state_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
