-- The stats server's database (docs/architecture.md, Statistics). It holds no account, no device and no address: a game is stored under the SHA-256 of its run id and nothing ties it to who sent it,
-- and the signal's counters hold a number for a day, a week or a month, never a row for a device. stats/stats.test.ts fails when a column is named for an account, a device or an address.

-- One finished game. `run` is the hash. `seat1` and `seat2` are each seat's heroes as sorted codes joined by a comma (the line-up), and `decks` says whether the seats' decks were all pre-built decks
-- ("prebuilt"), none ("own"), a mix ("mixed") or not known ("unknown"): both are read back by the totals job. `verified` is 1 for a row read from an online save or sent by the multiplayer server.
CREATE TABLE games (
  run TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  mode_card TEXT,
  seats INTEGER NOT NULL,
  seat1 TEXT NOT NULL,
  seat2 TEXT,
  decks TEXT NOT NULL,
  result TEXT NOT NULL,
  loss_cause TEXT,
  rounds INTEGER NOT NULL,
  score INTEGER,
  threat1 INTEGER NOT NULL,
  threat2 INTEGER,
  minutes INTEGER,
  day TEXT NOT NULL,
  engine_version INTEGER,
  heroes_destroyed INTEGER,
  verified INTEGER NOT NULL
);
CREATE INDEX games_scenario ON games (scenario_id);
CREATE INDEX games_day ON games (day);

CREATE TABLE game_heroes (
  run TEXT NOT NULL REFERENCES games (run),
  seat INTEGER NOT NULL,
  code TEXT NOT NULL,
  PRIMARY KEY (run, seat, code)
);
CREATE INDEX game_heroes_code ON game_heroes (code);

CREATE TABLE game_enemies (
  run TEXT NOT NULL REFERENCES games (run),
  name TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (run, name)
);

CREATE TABLE game_feats (
  run TEXT NOT NULL REFERENCES games (run),
  id TEXT NOT NULL,
  PRIMARY KEY (run, id)
);
CREATE INDEX game_feats_id ON game_feats (id);

-- The count signal: devices that sent a flag, for a day (slot 2026-12-14), a week (2026-W50), a month (2026-12) or ever (slot "ever"), by kind of app and version.
CREATE TABLE signals (
  period TEXT NOT NULL,
  slot TEXT NOT NULL,
  app TEXT NOT NULL,
  version TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (period, slot, app, version)
);

-- The totals document the daily job writes (stats/totals-job.ts); `GET /totals` reads the one row.
CREATE TABLE totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  made_at INTEGER NOT NULL,
  body TEXT NOT NULL
);
