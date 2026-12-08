# Plan: accounts for online backups

A player can sign in with Google or Discord on the Saves page of Settings, and keep backups of their saves online. Nothing else in the app knows that accounts exist. The app plays as it does today for a player who never signs in: offline, with no request and no prompt. Achievements and feats are not built; section 8 says what this plan leaves ready for them.

Sections 1 to 7 are run by `orchestrator` in order. Each section leaves `pnpm test`, `pnpm lint` and `pnpm typecheck` green.

## Decisions

- **Accounts exist only for online backups, and later for achievements and feats** (user instruction, 2026-12-08). The sign-in is Google or Discord OAuth. No password, no email sign-in, no profile, no friends, no rooms.
- **Sign-in lives on the Saves page of Settings and nowhere else** (user instruction, 2026-12-08). No launch prompt, no onboarding step, no banner, no badge, no toast or notice on another screen. A session that ended is said on the Saves page only.
- The rest are the agent's recommendations of 2026-12-08. The user can change any of them before section 2 starts.
  - **Backend.** A third Cloudflare Worker, `accounts/`, beside `webapp/` and `discord/`, at `account.ringsplayer.app`, with D1 for the rows and R2 for the files. The web app's Worker stays as it is: GET and HEAD only, no state.
  - **What is uploaded.** The backup file the app makes today (`src/screens/settings/web/backup-db.ts`, `exportBackup`): the whole `user.db`. One format on every client, so a file made by Make a backup and an online backup restore the same way, through the same checks.
  - **No merge.** An online backup replaces what is on the device, as a file restore does, after the same question in place. Two devices do not sync row by row. `docs/brief.md` (Stack) keeps row sync as a later choice.
  - **Manual first, automatic as a switch.** Back up online is a button. Back up automatically is a switch on the same page, off by default.
  - **What the server knows.** The provider's name and the provider's id for the account, and the backups. It stores no email, no name and no picture. The label the page shows ("Signed in with Google as ...") is sent to the device once at sign-in and kept there.
  - **One provider identity is one account.** Google and Discord are not linked to each other.
  - **Limits.** A fixed number of backups for each account (the oldest is deleted), a size limit for one file and a request rate limit. The numbers are constants in `accounts/limits.ts`.
  - **No encryption with a passphrase.** A passphrase is one more thing to ask and to lose. The files are private to the account, and `PRIVACY.md` says the server can read them.
  - **Deletion.** Delete account and online backups is on the Saves page. It deletes every row and file at once.

## Open points for the user

- **Sign in with Apple.** App Store Review Guideline 4.8 asks an app with a third-party sign-in to offer one more that limits what it collects. The iOS app ships through SideStore, AltStore and TestFlight. A TestFlight review can refuse the build for it. The choice is: add Sign in with Apple on iOS only, or leave accounts out of the iOS build.
- **Row sync between devices.** Not in this plan. If it is wanted, it is a second plan, after this one.
- **Cost.** The Cloudflare free plan covers D1 and R2 at this project's size. The limits above hold it there.

## What must stay true

- With no sign-in, the app makes no request to `account.ringsplayer.app`. The existing request rules stand (`PRIVACY.md`, Network connections).
- Signed in, the app calls the account server only from the Saves page, and from the automatic backup when its switch is on.
- The session token is never in `user.db`, so no backup file holds it, and a restore cannot change who is signed in.
- A restore from an online backup runs `restoreBackup` unchanged: a file from the server is as untrusted as a file from a disk.
- Sign out removes the token from the device. It leaves the saves on the device and the backups online.
- The save path does not change: an intent still writes synchronously to `user.db` (`.claude/rules/code-standards.md`, Saving). An upload never delays a tap.

## 1. The rule change in the docs

`docs/brief.md` says no accounts, no auth and no backend (Product, Non-goals and Stack). Rewrite those lines to the new rule, with the authority stamp: accounts for online backups only, signed in from Saves only, no server in the play loop. `docs/brief.md` (Persistence and shipping, and Screens) gains the online backup. `docs/architecture.md` gains a section, Accounts, that names the Worker, the client module and the containment test. `PRIVACY.md` and `SECURITY.md` are rewritten in section 7, when the feature ships, so they never say more than a release does.

## 2. The account server

`accounts/` holds a Worker, tested with Vitest as `discord/worker.test.ts` is.

- **Sign-in.** The server does the OAuth exchange, so the provider's client secret is a Worker secret and no build holds one. Google asks for the `openid` and `email` scopes; Discord asks for `identify`. The email or the Discord name is read once for the label and not stored.
  - `GET /sign-in/<provider>?challenge=<hash>&return=<web|app|poll>` sends the browser to the provider, with a `state` that holds the challenge.
  - `GET /callback/<provider>` checks `state`, exchanges the code, finds or makes the account and stores a one-use grant under the challenge. It then goes back to the app (section 4).
  - `POST /session` takes the verifier whose hash is the challenge and answers with the session token and the label. The grant is deleted. This is PKCE between the app and this server, so a second app that sees the callback gets nothing.
- **Backups.** Each needs the token, sent as `Authorization: Bearer`.
  - `GET /backups` lists them: id, time, size, the client that made it and the app version.
  - `PUT /backups` stores one. The server checks the size and the SQLite header, and deletes the oldest past the limit.
  - `GET /backups/<id>` and `DELETE /backups/<id>`.
- **Account.** `DELETE /session` signs out. `DELETE /account` deletes the account, its sessions and its files.
- **Storage.** D1 tables `accounts`, `sessions` (the token's hash, never the token) and `backups`. R2 holds each file under the account's id. A table `records` is not made; section 8 says why.
- **Headers.** CORS allows the web app's origin and the desktop's `app://middle-earth-player`. No cookie is set. Request logs are off, as in `webapp/wrangler.toml`.
- **Deploy.** `pnpm accounts deploy --target test|production`, by the release workflow only, as `docs/releasing.md` (Web app) says for the web app. The OAuth secrets are secrets of the `release` environment.

The user makes the two OAuth apps (Google Cloud console, Discord developer portal) and the D1 database and R2 buckets. `docs/development.md` gains the steps.

## 3. The client module

`src/screens/account/` holds everything, as plain async functions over an `AccountIo` (the fetch, the token store, the browser opener), so tests run them with no network, as `phone-backup-run.ts` does with `PhoneIo`.

- `session.ts`: the state (signed out, signing in, signed in with its label, session ended) in a small store that only the Saves page subscribes to.
- `token-store`: the token's place on each client. The phone uses `expo-secure-store` (a new dependency, pinned). The web app and the desktop app use the origin's storage, outside the saves.
- `api.ts`: the calls of section 2, each with a time limit, each returning a result or the sentence to show.
- `online-backup-run.ts`: back up (flush the runs, `exportBackup`, upload), list, restore (download, then the existing `restoreBackup` or `restoreKeepingWebRow`), delete.
- `words.ts`: every sentence, with its test.

`scripts/checks/account-contained.test.ts` fails when a file outside `src/screens/account/` and the two Saves pages imports the module, and when a file outside the module names the account host. That test is the containment rule.

## 4. Sign-in on each client

The provider's page always opens in the system browser or the same tab, never in a web view inside the app: Google refuses those.

- **Web app.** The Saves page saves to storage (`savedToStorage`), then the tab goes to the sign-in URL. The callback returns to `/settings/saves`, where the page exchanges the verifier. No popup: the site's `Cross-Origin-Opener-Policy` cuts a popup from its opener.
- **Phone.** `Linking.openURL` opens the browser. The callback returns through the app's scheme (`middleearthplayer://settings/saves`), which Expo Router opens on the Saves page.
- **Desktop.** `allowExternal` (`desktop/policy.ts`) gains the sign-in URL, so it opens in the system browser. The callback page says "Go back to Middle-earth Player". The Saves page asks `POST /session` every few seconds while it is open and waiting, and stops after a few minutes or on Cancel. `allowRequest` and the Content-Security-Policy (`desktop/serve.ts`) gain the account host; `pnpm desktop smoke` still finds no request with no sign-in.
- **Web app headers.** `connect-src` gains the account host (`scripts/webapp/site.ts`).

A sign-in the player leaves half done says nothing and leaves the page signed out.

## 5. The Saves page

One new group, Online backup, under Back up and Restore on both Saves pages (`phone-saves.native.tsx`, `web/backup-group.tsx`), built from the kit the page already uses (`SettingChoice`, `SecondaryButton`, `TextButton`, `AskInPlace`). `designer` and `ux` review it. `docs/design-system.md` (Settings) gains its words and test ids.

- **Signed out.** One row: the title Online backup, a line that says what signing in does and what the server keeps, and two quiet buttons, Sign in with Google and Sign in with Discord.
- **Signed in.** The label, then Back up online with the time of the last one, then the list of online backups (time, client, size). A backup's row has Restore, which asks in place as the file restore does, and Delete. Below: the Back up automatically switch, Sign out, and Delete account and online backups, which asks in place.
- **Session ended.** The signed-out row, with one line that says the session ended.
- The Settings search finds the group ("account sign in online cloud google discord"). The Saves row on the first Settings page keeps its summary; it does not name the account.
- The file backup stays first on the page and works the same with or without an account.

## 6. Automatic backup

With the switch on, the app uploads a backup when it leaves the foreground, if a save changed since the last upload and the last upload is older than the interval in `src/screens/account/auto.ts`. A failed upload says nothing and is tried at the next leave; the Saves page shows the time of the last one that worked. The web app has no reliable leave event for a long request, so there the upload runs when the Saves page or the app opens. The switch is stored on the device, outside the backup.

## 7. Privacy, security and release

- `PRIVACY.md` is rewritten where it says no accounts and no server: what signing in sends to Google or Discord, what the account server stores, that the server can read a backup, how long a backup is kept, and how to delete everything. The first paragraph says the app collects nothing from a player who does not sign in.
- `SECURITY.md` gains the account server: the token, the PKCE step, the CORS list, the restore checks, the desktop policy lines.
- The Google OAuth consent screen and the Discord app need the privacy policy's URL. The stores' forms that ask about accounts and data deletion (Google Play's data safety form, App Store privacy details) change with the first release that has the feature.
- `guide/questions.md` (Campaigns, saves and updates) gains the online backup.
- The first release ships the account server to the test target, then to production before the app release that names it.

## 8. Ready for achievements and feats

Not built. When they exist, they are earned and stored on the device first, in `user.db`, so they work offline and with no account, and they are in every backup. An account then adds one thing: a copy on the server under a new kind beside `backups`. The server's account and session rows need no change for that, and the Saves page stays the only place to sign in. A screen that shows achievements reads the device's rows and never asks for an account.
