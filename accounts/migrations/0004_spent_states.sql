-- A sign-in's state is a sealed value that carries its own expiry, so nothing is stored when a sign-in starts (store-pending.ts). A callback spends its state with one insert before it asks the
-- provider anything: this row stops the same state from being used twice. The scheduled run removes a row when its state has expired.
DROP TABLE states;
CREATE TABLE spent_states (
  state_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
