-- How each dealt online game ended (docs/architecture.md, Statistics, Online game ends), told once by the room server (rooms/ends.ts). No room code, no account and no time of day: the day, the scenario, the
-- difficulty, whether the table was public, the end, and for a seat's result the loss's closed word and the round. `minutes` is the time from the deal, rounded to five, null for a game the room abandoned.
CREATE TABLE online_games (
  day TEXT NOT NULL,
  scenario_id TEXT NOT NULL,
  difficulty TEXT,
  public INTEGER NOT NULL,
  end_kind TEXT NOT NULL,
  loss_cause TEXT,
  rounds INTEGER,
  minutes INTEGER
);
CREATE INDEX online_games_day ON online_games (day);
