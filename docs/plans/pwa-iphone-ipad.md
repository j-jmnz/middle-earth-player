# Plan: a web app for iPhone and iPad on Cloudflare

A player opens `https://ringsplayer.app` in a browser, adds it to the Home Screen on an iPhone or iPad, and plays offline, with no SideStore, AltStore or TestFlight. Offline play is part of the first public release (user decision, 2026-12-01). The build is finished and checked in Chromium. What is left is on the user's devices and in one unconfirmed slow state, below.

## Where it lives

- The export, headers, manifest, service worker, offline play, the picture queue, browsers, install steps, files over the asset limit: `docs/architecture.md`, Web app
- The screens (install steps, browser screens, Pictures on this device): `docs/design-system.md`, Install steps
- Build, check and deploy commands: `docs/development.md`, The web app on Cloudflare
- The jobs, the Cloudflare setup the owner does once, troubleshooting: `docs/releasing.md`, Web app
- The permanent origin and who deploys: `docs/agents/release-standards.md`, Tags and releases
- Saves, backup, the play-in-a-browser way: `docs/brief.md`, Persistence and shipping
- What the host sees: `PRIVACY.md`. Steps for players: `guide/install.md`.

Settled decisions: the site is public and serves every card picture and the music loops, and its pages carry `noindex` (2026-11-23). The origin `https://ringsplayer.app` never changes, since it holds the saves (2026-11-23). The asset mirror bucket stays private and is a build cache; the site has its own buckets. The app is cached at install, so it always opens offline, and a card with no picture on the device is drawn as its text (2026-11-23). Save sync between devices is not planned: Back up saves and Restore move a game. The SideStore IPA and TestFlight stay until the web app has proved stable.

## Open: device checks before the first public release

No cloud session can run Safari or iOS. WebKit in CI (Playwright's build) is not iOS. On an iPhone and an iPad (the oldest the user has, iOS 17 or later), in Safari and from the Home Screen, on the test site of a dry run:

1. `crossOriginIsolated` is true, `user.db` opens, a save survives a relaunch and a week, Back up saves and Restore work, and the copy of `user.db` to storage ends the "Sync operation timeout" faults seen on an iPad with OPFS.
2. A full scenario from a save fixture plays: time one accepted intent, note any page reload, and the table's frame rate with pictures on High and Low. If memory reloads appear, lower the picture cache and the default quality on the web app and release decoded pictures when the table is hidden; none of that is built.
3. A booklet opens (the Dream-chaser booklet comes from R2), the music starts after the first tap, and a RingsDB deck imports.
4. The in-app screen on a real Discord, Facebook and Instagram link, and the cannot-run screen never shows on a Safari that runs the app.
5. Pinch and double-tap zoom off on the table, no bounce behind the canvas, no text selection by a long press on the table, the notch and the Home indicator in standalone, and the keyboard over the deck search.
6. The Screen Wake Lock in Safari and, from iOS 18.4, in the Home Screen app; audio paused when the app is hidden.
7. The first launch's pictures question and Download everything now, with the storage the page reports.

## Open: a slow state on Safari's engine

Pull request 296 suspected the screens' blends (`mix-blend-mode`) of a slow state on Safari's engine. It was never confirmed, and the test controls are gone. A device check that finds slow screens starts there.

## Not built

The campaign tile's own tap to start or stop a download (the tap is on the campaign setup screen and in Settings), and a Pictures page of its own (Settings, Saves holds it).
