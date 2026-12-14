# Plan: statistics and the profile

Not built. The app sends nothing about a game today, and `PRIVACY.md`, `SECURITY.md` and the README say it has no analytics. This plan adds three things that share no data path: a profile each player reads on their own device, a community set of game rows that no one can tie to a player, and counts of active devices and accounts. No personal information and no per-player record of play is ever kept on a server. No rule of play, golden or `data/` file changes.

Sections 1 to 7 are run by `orchestrator` in order. Section 1 has no network and can ship alone.

## Decisions

- **The profile is the device's** (user instruction, 2026-12-14). It is worked out from the `runs` the device holds, for every player, signed in or not, with no request. A signed-in player has it on each device because the online save carries the runs.
- **The server reads the games of an uploaded save** (user instruction, 2026-12-14). Anyone who keeps an online save contributes their games. Online multiplayer, when it is built, contributes each of its games once, by the same row.
- **A row has no owner.** A game is stored under the SHA-256 of its run id, with no account, device or address, and a game the server already holds is ignored. The server keeps no list of which account gave which game.
- **A signed-out device sends a count signal** (user decision, 2026-12-14): at most once a day, four flags and nothing else, on by default with a switch. It is how the project knows how many devices are in use.
- **A signed-out player can send their games by choice** (user decision, 2026-12-14): off until they say yes. These rows are marked unverified.
- **No identifier, ever.** No install id, no fingerprint, no device model, no locale. A count that needs one (how many players come back) is not made.
- **A signed-in player gets no notice and no switch** (user decision, 2026-12-14). Every online save contributes from the release that carries this. `PRIVACY.md` says today that the project does not look at the save, so that sentence changes in the same change, the sign-in's Continue page says what is read, and the release notes say it.
- The rest are the agent's recommendations of 2026-12-14:
  - **A Worker of its own.** `stats/`, a fourth Worker beside `webapp/`, `discord/` and `accounts/`, at `stats.ringsplayer.app`, with its own D1 database that holds no account table. A signed-out app still makes no request to the account server.
  - **A small cell is not shown.** A rate or an average appears only for a hero, a quest or a line-up with at least a floor of games (one constant in `stats/limits.ts`).
  - **The totals are read in the app**, from the profile on a tap.
- **The screens follow the proposals on the design canvas** (user approval, 2026-12-14; https://claude.ai/artifact/DDbPeJKNmk7zeTMuLtVbHk). The Profile opens from a row on History, under the Campaign and Standalone switch, with the totals under its name. It shows four tiles (games, won, win rate, time played), then Quests and Heroes you play most as rows with a bar of the player's rate; on a wide screen the two lists stand side by side. Compare with all players puts a mark for everyone's rate on each bar; a quest or hero under the floor reads "Too few shared games". A feat's sheet adds one block under its earned line. Settings gets a Community category above About; signed in, its games switch is hidden and a section says what the online save adds.

## What a game row holds

Every field is an id from the app's own lists or a small number; there is no free text.

| Field | From | Note |
| --- | --- | --- |
| `run` | SHA-256 of the run's id | The key. The run id is random and names nothing outside the save. |
| `scenarioId`, `kind` | the run | Campaign or standalone. |
| `difficulty`, `modeCard` | `setup` | |
| `heroes` | the run | Card codes for each seat. |
| `prebuilt` | `setup` | For each seat. No deck id, card list or pack list. |
| `result`, `lossCause` | the run | |
| `rounds`, `score`, `threats` | the run | |
| `minutes` | `activeMs` | Rounded to five minutes. |
| `day` | `endedAt` | The UTC date only. |
| `engineVersion` | the run | |
| `heroesDestroyed` | `play` | One number. Absent when the run has no play facts. |
| `enemiesDestroyed` | `play` (`destroyedAt`) | For each enemy, by printed name, how many times it was destroyed. Names from the app's own card list only. Absent when the run has no play facts. |
| `feats` | the device's `feats` rows and printed achievements that name the run | Ids from the app's own lists. A feat no game earns (a campaign log's) is never sent. |
| `verified` | the path | True for a row read from an online save or sent by the multiplayer server. |

Never kept: a deck, a note, a name, a save or campaign id, an intent, a seed, any `play` fact but the two above, a time of day. A run that was back-filled or has no `setup` gives no row.

## What a count signal holds

`firstToday`, `firstThisWeek`, `firstThisMonth` and `firstEver`, from the last day the device remembers it sent one, with the kind of app (phone, web, desktop) and its version. The server adds each flag to a counter for that day, week or month. It stores no row for a device.

## 1. The profile

- `src/campaign/profile/`: a pure fold over run rows to the profile's figures, with its test:
  - games, wins and rate in all, by scenario, by hero, by sphere and by seat count; rounds and time for each scenario; best scores; the heroes and line-ups played most; a month-by-month count;
  - how each lost game ended (the loss cause), by quest;
  - the threat at the end, on average, and the closest escapes (the wins with the highest end threat);
  - the win rate by difficulty and by mode card, and pre-built decks against the player's own (`setup`);
  - from the `play` facts, where a run has them: enemies destroyed in all, by phase and by trait, the biggest attack, locations explored, the largest quest push (`questSizes`), heroes and allies lost, and the quests that destroy the most heroes;
  - win and loss streaks, games each week, the longest game;
  - progress through each campaign and cycle: the quests won at least once and the quests never won, against the catalog's list;
  - the hero pairs that win most often together.
- A Profile screen (`src/screens/profile/`, route `profile`), reached from a row on History (Decisions, the screens). It selects only the columns the fold reads (`.claude/rules/code-standards.md`, Saving), runs after the first paint and caches on the save and the catalog version. The earned feats' counts link to the Feats screen.
- `designer` writes it into `docs/design-system.md`; `ux` reviews it; `pnpm browser shot` shows it.

## 2. The stats Worker

- `stats/worker.ts`, `routes-signal.ts`, `routes-report.ts`, `routes-totals.ts`, `ingest.ts`, `store.ts`, `limits.ts`, `ids.generated.ts`, `wrangler.toml`, `migrations/`. Request logs off. It imports nothing from `src/`.
- `stats/ids.generated.ts` holds the scenario ids, hero codes, loss causes, difficulties and mode cards a row may name, written by `pnpm data build` as `accounts/share-ids.generated.ts` is.
- One check for every row, whatever its path: each field is in the lists and within plausible bounds, the day is not in the future. A row is inserted under its hash and ignored when the hash is there; a verified row replaces an unverified one.
- `Ingest`, an RPC entrypoint the account server and, later, the multiplayer server call through a service binding (as `BOT` is bound in `accounts/wrangler.toml`): it takes rows and marks them verified. No public route reaches it.
- `POST /report`: a batch of rows from a signed-out device, stored unverified. `POST /signal`: the four flags. Neither stores an address or a header. A Cloudflare rate rule covers both.
- `GET /totals`: one JSON document a daily job writes: games by month and by seat count; for each scenario, games, wins and the rounds' median and quartiles for wins and losses, by difficulty; for each hero, games and wins, in all and by seat count; the line-ups played most and, for each scenario, the line-ups that win most; for each scenario, the share of each loss cause, the end threat's median, the heroes destroyed in a game on average and the enemies destroyed most; win rates by difficulty and by mode card, and for pre-built decks against the players' own; for each feat and printed achievement, the games that earned it. A cell under the floor is left out. Verified rows and all rows are given apart.
- Tests with the pattern of `accounts/test-kit.ts`: a duplicate, an unknown id, a future day, the floor, each flag's counter, a verified row over an unverified one.

## 3. Reading an online save

- After `PUT /save` has stored the file and answered (`accounts/routes-save.ts`), the account server reads the `runs` table of the same bytes and, for the feats each run earned, the ids and run ids of the feats and printed-achievement tables, builds the rows and hands them to `Ingest`. It reads no other table and no other column of those. A file it cannot read changes nothing for the upload.
- It reads the save of every account, whatever the version of the app that sent it. The sign-in's Continue page (`accounts/pages.ts`) says that the finished games of an online save add to the statistics, with no link to the account.
- The reader is a read-only SQLite reader in the Worker. The implementer measures a pinned WebAssembly build against a small reader of the one table on the largest save `MAX_SAVE_BYTES` allows, and keeps the one that stays inside a Worker's memory. A test builds a `user.db` with the app's own migrations (`drizzle/`) and reads it, so a change to the `runs` table fails in the repository before it fails on the server.
- The account server keeps nothing of what it read. The count of accounts in use comes from rows it already has (the time of each account's last upload), written into `/totals` by the daily job through `Ingest` as one number for each month.

## 4. The app's half

- `src/screens/stats/`: `host.ts` (the address and `STATS_SERVER_LIVE`, false until section 7), `api.ts`, `signal.ts`, `queue.ts`, `device-record.ts` and its `.native` variant. A containment test like `scripts/checks/account-contained.test.ts` keeps the address and the module there.
- The device's record (the signal's switch, the reports' switch, whether the notice was shown, the last day a signal went) lives outside `user.db`, where the account's record lives, so no backup carries one device's choice to another.
- **The signal** goes a few seconds after the app opens, at most once a day, and, on a signed-out device, never before the notice below was shown. A signed-in device sees no sheet and sends the signal from its first open: the policy, the release notes and the Community page's switch tell that player of it. A player who signs out later is not shown the sheet for the signal again, only asked about the games. **A report** (signed out, reports on) is queued when its run is written, and saying yes also queues the finished games already on the device (user decision, 2026-12-14) and sent in a batch when the app leaves the foreground or opens. A failed request waits; nothing is shown and no tap waits for it. A signed-in device queues none: its save carries the games.
- **The notice**, for a signed-out player only (user decision, 2026-12-14): one sheet at the first open after the update, after the first-launch pictures sheet and never over it. It is brief and leads with what the player gets; the full lists are on the Community page. Part 1: "Help us know how many players we have. A count of players tells the project which quests and features to build next. Once a day the app says "in use", with no identifier and nothing about your games. Turn it off in Settings, Community." Part 2: "See how your games compare with everyone's. Share your finished games, and help build the win rates of each quest and hero for all players. The app sends only the quest, the heroes, the result, the rounds, the score and the feats the game earned, with no link to you." Share my games and Not now have the same weight, and no answer is asked for twice.
- Settings has a Community page with the switches and both lists above in full. Settings search finds it.
- `desktop/policy.ts` allows exactly `/signal`, `/report` and `/totals` on the stats host, with its test; the web app's CSP (`scripts/webapp/site.ts`) adds the host to `connect-src`.
- With `STATS_SERVER_LIVE` false, or in a development build, no listener, timer or request exists.

## 5. The totals, shown

- **No public page for the moment** (user decision, 2026-12-14). The web site gets no statistics page and the README no link.
- The counts of devices and accounts are the project's own figures, so `/totals` leaves them out: `pnpm stats counts` reads them from the stats database with the owner's Cloudflare login, as `pnpm accounts deploy` uses it.

- The Profile screen has All players: on a tap it gets `/totals` and sets the player's rate for each quest and hero beside everyone's. The Feats screen shows how rare each feat is from the same document, when the profile has fetched it: "Earned in 2% of shared games": a percentage of the games, since with no identifier the server cannot count the players who hold it. Under 1% reads "Earned in fewer than 1% of shared games". Neither asks anything until the tap.

## 6. The promises

In the same change as the first request (`.claude/rules/code-standards.md`, Making a change).

- `PRIVACY.md`: the opening paragraph, a Statistics section (the row, the signal, that a stored row has no owner and so cannot be found again to delete), The server can read the online save (it now reads the games), Network connections and Children. `SECURITY.md` and the README's "No tracking" tile follow in their own words.
- `scripts/checks/privacy-policy.test.ts` fails when the policy lists a field the row's schema does not hold, or misses one, and reads the floor and the intervals from the code.
- `docs/brief.md` (Persistence and shipping) states the rule of Decisions. `docs/architecture.md` gets a Statistics section beside Accounts; `docs/development.md` and `docs/releasing.md` get the Worker's deploy.
- `docs/phases/STATUS.md`, Standing decisions: one line for the user's decisions above, with the date.

## 7. Going live

- The user creates the D1 database and the route; the change that puts their ids in `stats/wrangler.toml` sets `STATS_SERVER_LIVE`, and a check like `scripts/checks/account-live.test.ts` holds the two together.
- `release.yml` deploys the stats Worker before the account server, which binds it. A test target on a workers.dev name comes first.
- The release's commit has a `Notes:` line for players: the profile, the statistics, that the games of an online save now add to them with no link to the account, and where a signed-out player turns each part off.

## Exit

- `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm data check` are green; `pnpm desktop smoke` passes. `pnpm test phone-bundle` is not an exit: the Profile and the themed sheets change the phone bundle on purpose.
- A traced session (`pnpm browser run`) with both switches off makes no request to the stats host; with the signal on, one `/signal` a day; with reports on, one `/report` for a finished game and none on the next flush.
- The same file uploaded twice adds its rows once.
- The stats database's schema has no column that holds an account, a device or an address.
- This plan is deleted by the change that completes section 7.
