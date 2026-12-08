-- The account server's tables (docs/architecture.md, Accounts). Nothing here holds an email, a name or a picture: an identity is a
-- provider and the id that provider gave, and a session is the hash of its token. There is no table for achievements.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

-- At most one identity of each provider for an account, so a sign-in with a provider finds one account.
CREATE TABLE identities (
  provider TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts (id),
  PRIMARY KEY (provider, provider_id)
);
CREATE UNIQUE INDEX identities_by_account ON identities (account_id, provider);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_by_account ON sessions (account_id);

-- The online save: the facts of the current file and of the safety copy it replaced. The files are in R2 under <account id>/<revision>.
CREATE TABLE saves (
  account_id TEXT PRIMARY KEY REFERENCES accounts (id),
  revision TEXT NOT NULL,
  changed_at INTEGER NOT NULL,
  size INTEGER NOT NULL,
  client TEXT NOT NULL,
  app_version TEXT NOT NULL,
  uploaded_at INTEGER NOT NULL,
  prev_revision TEXT,
  prev_changed_at INTEGER,
  prev_size INTEGER,
  prev_client TEXT,
  prev_app_version TEXT,
  prev_uploaded_at INTEGER,
  prev_expires_at INTEGER
);

-- A sign-in that has left for the provider: one use, with an expiry. link_account_id is set when the sign-in adds an identity to that account.
CREATE TABLE states (
  state_hash TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  challenge TEXT NOT NULL,
  return_kind TEXT NOT NULL,
  link_account_id TEXT,
  expires_at INTEGER NOT NULL
);

-- The result of a callback, waiting for the app's verifier (PKCE): one use, with an expiry. label_sealed is the email or the Discord name,
-- encrypted with a key only the Worker holds, so no row reads as one; the row is deleted when the app collects it.
CREATE TABLE grants (
  challenge TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  -- session: a sign-in, which gets a token. linked: an identity was added to account_id, which needs none. conflict: the identity has an account of its own (other_account_id), joined only by a confirmed join.
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL,
  other_account_id TEXT,
  label_sealed TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- The one-use code that lets a signed-in session add a second identity.
CREATE TABLE links (
  code_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id),
  expires_at INTEGER NOT NULL
);

-- A join the player may confirm: the identity's own account (from) into the signed-in one (into).
CREATE TABLE joins (
  ticket_hash TEXT PRIMARY KEY,
  into_account_id TEXT NOT NULL,
  from_account_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Requests counted for each account and kind in a window of time. No address is stored.
CREATE TABLE rates (
  key TEXT NOT NULL,
  slot INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (key, slot)
);
