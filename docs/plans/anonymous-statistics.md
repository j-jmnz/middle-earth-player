# Plan: going live with the statistics

The statistics and the Profile are built and tested. The Worker, the account server's read of an online save, the app's half and the Profile are described in `docs/architecture.md` (Statistics, Accounts), `docs/design-system.md` (Profile, Settings) and `PRIVACY.md`. The app makes no request to the stats server until `STATS_SERVER_LIVE` is `true` (`src/screens/stats/host.ts`). What is open is the owner's steps, then one change.

## The owner's steps

Follow `docs/development.md`, The stats server on Cloudflare, for the commands.

- Create the two D1 databases (`ringsplayer-stats-test`, `ringsplayer-stats`) and note their ids.
- Add the route `stats.ringsplayer.app` to the zone (`stats/wrangler.toml`, `[env.production]`).
- Add the Cloudflare rate-limiting rule the comment at the top of `stats/wrangler.toml` gives (30 requests in 10 seconds for `/report` and `/signal`, counted per address, Block for 10 seconds). The Worker keeps no address, so only the zone can count them.

## The change that goes live

One change, made after the steps above:

- Put the database ids in `stats/wrangler.toml` and set `STATS_SERVER_LIVE` to `true`. `scripts/checks/stats-live.test.ts` holds the two together, and `release.yml` deploys the stats Worker before the account server.
- Give the release commit a `Notes:` line for players: the Profile, the statistics, that the games of an online save now add to them with no link to the account, and where a signed-out player turns each part off.
- Run `pnpm browser run` with both switches off (no request to the stats host), with the signal on (one `/signal` a day) and with reports on (one `/report` for a finished game and none on the next flush).
- Delete this plan in the same change.
