# Plan: a faster full suite

`pnpm test` plays more games with every scenario, and its time grows with them. This plan cuts the time of a full run without removing a check. Each section is one task with its own measure. Sections 5 and 7 change what a full run does, so they wait for the user's decision.

## Baseline

Measured on 2026-12-04 at `052a6cc`, on 4 cores: `pnpm test` takes 626 s for 2,131 files, about 2,400 CPU-seconds. The four workers are busy for almost the whole run, so a better file order gains nothing: the work itself must shrink.

| Group | CPU-seconds | Share |
| --- | --- | --- |
| Scenario card tests (`spec.test.ts`, `lines`, `audit`, `card-lines`) | 725 | 30% |
| Golden games (`golden.test.ts`) | about 550 | 23% |
| Encounter sweep (`scripts/card-smoke/encounter-sweep-*.test.ts`) | 352 | 15% |
| Card smoke (`scripts/card-smoke/suite-*.test.ts`) | 233 | 10% |
| `src/play` | 118 | 5% |
| `src/campaign/fixtures.test.ts` | 59 | 2% |
| `src/campaign/nightmare-games.test.ts` | 42 | 2% |
| Everything else | about 320 | 13% |

Three facts from the CPU profiles decide the order of the sections.

- The golden suite plays its games in a `beforeAll` hook. Vitest's per-test times leave hooks out, so the reports show 58 s for the goldens while they take 149 s of wall time alone on four workers.
- In every file that plays games (goldens, both smokes, fixtures, Nightmare: about 1,250 CPU-seconds), `reduce` is 74% to 82% of the time. Inside it, the constant scan (`constantInstructions`, `syncConstants`) is 13% to 17%, the pick candidates (`pickCandidates`) 9% to 12%, `legalIntents` 5% to 14% and `effectsOfCard` 5%.
- In a card spec file, about half the time is the harness, not the engine. Each row runs a second time on a new effect list (`withoutLine`), and every index keyed by the list is built again for it: `gameReads` and `mentions` take 29%, `scenarioDefinition` and `stageOf` 18%, `verbCodes` 4%.

CI runs the suite on four runners. The shards take 183 s to 253 s, and the pull request waits for the slowest.

## 1. Measure the whole file

`scripts/tools/test-cost-reporter.ts` already reads each file's time with its hooks and its collect. Add `pnpm test cost`: a full run with that reporter that prints the groups of the table above and the 20 slowest files, and writes the times to `.cache/test-times.json`. Every later section reports its before and after from this command (`Measure:` lines).

Exit: the command's golden group is within 10% of the wall time of the golden files run alone.

## 2. Make the card spec harness cheap

No rule changes; only how a row's table and effect list are built.

- `stageOf` and `recordInstructions` (`src/catalog/scenario-data.ts`) find a card's records with `effectsOf`, not with a scan of the whole list for each stage.
- `scenarioDefinition` is built once for each scenario, campaign and effect list in the harness (`tableFromLayout`, `test/harness/layout.ts`), not once for each row.
- A list that `withoutLine` builds names its base list and the card codes it changed. The indexes keyed by a list (`READERS` in `game-reads.ts`, `VERB_CODES` in `constant-records.ts`, `BY_CODE` and `BY_ID` in `listen.ts`) copy the base list's entry and build again only for those codes. One helper holds this, so no cache is written twice.

Expected: 250 to 350 CPU-seconds less. Exit: every spec test passes and fails as before (a row still fails without its records), goldens unchanged, and the measure.

## 3. Speed up the engine's hot paths

The engine's time is the suite's time, and the app's. Each point is its own commit with its profile numbers. No golden, step log or `data/` file moves (`.claude/rules/code-standards.md`, State and caches).

- The constant scan: `scanConstants` filters and sorts every card for each new state. Keep the sorted in-play sources for a cards record (`state.cards`), which most states of one step share, and read each card's constant records from an index of the effect list.
- `effectsOfCard`: return the indexed list when the card shows its one printed side and nothing lends it text, with no new array.
- Pick candidates (`candidatesOf`, `matchesPick`): filter by zone and controller before the full match.
- `legalIntents` and `passIntents`: share the play-window checks (`playWindowReason`) between the offers of one state.

Take the profile again after each point; stop when no function holds more than 5% of `reduce`. Target: a quarter less time in `reduce`, about 230 CPU-seconds. Exit: `pnpm test`, `pnpm data check`, and a soak of five minutes (`pnpm test encounter --all --minutes=5`).

## 4. Bring the goldens under their limit

A scenario's goldens hold at most 3,000 intents (`.claude/rules/code-standards.md`, Test cost). The nine scenarios in `OVER_INTENTS` (`scripts/checks/test-cost.test.ts`) hold 38% of all golden intents. For each: keep a true solo win, a two-handed win, one win for each variant that changes the Resolution and one loss for each way to lose; remove the rest, and its pin when no reader is left (`pnpm test pins`). Remove the scenario's line from `OVER_INTENTS`.

Expected: about 28,000 intents less, a fifth of the golden time (about 110 CPU-seconds). Exit: `pnpm test scenario <id>` for each scenario changed; the records that no golden resolves keep a card test.

## 5. Replay one smoke game, not all

Needs the user's decision: it removes a check from the full run.

The encounter sweep replays each of its games from its intents and compares the two states. This is 30% of the sweep, about 105 CPU-seconds, and the goldens and the fixtures already hold the save's replay for every scenario. In the sweep, replay the first game of each scenario only. `pnpm test encounter` and `pnpm test scenario` replay every game, as now.

## 6. Split the long single files

A file runs in one worker, so a long file is a floor under the wall time of a run and of a CI shard.

- `src/campaign/fixtures.test.ts` holds one test of 44 s (the standalone fixtures). Split the standalone fixtures over shard files, as the card smoke is (`scripts/card-smoke/suite.ts`).
- `src/campaign/nightmare-games.test.ts` (42 s) is split the same way and added to `slowFiles` (`vitest.config.mts`).
- `scripts/tools/scenario-new.test.ts` runs the type checker once for each skeleton (three tests of 6 to 8 s). Type-check all skeletons in one run.

Exit: no file outside the smoke shards takes more than 20 s alone.

## 7. Skip a game file whose inputs did not change

Needs the user's decision: a full run would no longer play every game every time.

33 of the last 43 commits on `main` changed no file a game reads (`src/rules`, `src/catalog`, `src/effects`, `src/campaign`, `data/`, `test/`, the smokes). Their runs still played every game: more than half of the suite.

- A stamp for each heavy file (the goldens, both smokes, the fixtures, the Nightmare games): the hash of every file in its module graph (as `pnpm test reached` reads it), of `data/`, of the files it reads at run time (`golden.json`, the fixtures), of the lockfile and of the test configuration.
- A green run writes the stamps to `.cache/test-green.json`. The next run skips a heavy file whose stamp is there, and prints one line with the count of files it skipped and why. `pnpm test --all-games` plays everything.
- CI keeps the stamps of `main` in the Actions cache for pull requests. A push to `main` and the release workflow always play everything.

Expected: a change to screens, docs, scripts or the web app runs in about 220 s on 4 cores. A change to the engine gains nothing here.

## 8. More CI shards, dealt by weight

- The sequencer (`scripts/tools/test-sequencer.ts`) deals the heavy files in turn, whatever their size. Deal them by weight: a golden test by the intents in its `golden.json`, a smoke shard by its count of cards or scenarios, each to the lightest shard so far.
- Raise the matrix in `.github/workflows/test.yml` from 4 to 8. The repository is public, so runner minutes are free, and an install takes about 20 s.

Expected: the slowest shard goes from 253 s to about 140 s before the other sections, and the shards end within 20 s of each other.

## Order and result

Sections 1, 2, 6 and 8 are independent of each other and change no rule; run them first. Section 3 is the largest piece of work and follows section 1. Section 4 is one task for each scenario. Sections 2, 3 and 4 together should bring a local full run from 626 s to about 450 s; with section 7, to about 220 s for a change that touches no game input. These are estimates from the profiles: each section's measure replaces them.
