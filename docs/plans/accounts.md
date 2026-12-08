# Plan: accounts for an online save

A player can sign in with Google or Discord on the Saves page of Settings, and keep one copy of their saves online, to move them between devices. Nothing else in the app knows that accounts exist. The app plays as it does today for a player who never signs in: offline, with no request and no prompt. Achievements and feats are not built; section 9 says what this plan leaves ready for them.

Sections 1 to 8 are run by `orchestrator` in order. Each section leaves `pnpm test`, `pnpm lint` and `pnpm typecheck` green.

## Decisions

- **Accounts exist only for the online save, and later for achievements and feats** (user instruction, 2026-12-08). The sign-in is Google or Discord OAuth. No password, no email sign-in, no profile, no friends, no rooms.
- **Sign-in lives on the Saves page of Settings and nowhere else** (user instruction, 2026-12-08). No launch prompt, no onboarding step, no banner, no badge, no toast or notice on another screen. A session that ended is said on the Saves page only.
- **One account for each player** (user instruction, 2026-12-08). Google and Discord are two ways into the same account, not two accounts.
- **One online save, and the latest wins** (user instruction, 2026-12-08). The Saves page shows which of the two is the latest, the saves on the device or the online save, and a sync replaces the other one with it, so both hold the latest.
- **No TestFlight build** (user instruction, 2026-12-08), so no store review asks for Sign in with Apple.
- The rest are the agent's recommendations of 2026-12-08. The user can change any of them before section 2 starts.
  - **Backend.** A third Cloudflare Worker, `accounts/`, beside `webapp/` and `discord/`, at `account.ringsplayer.app`, with D1 for the rows and R2 for the files. The web app's Worker stays as it is: GET and HEAD only, no state.
  - **What is uploaded.** The backup file the app makes today (`src/screens/settings/web/backup-db.ts`, `exportBackup`): the whole `user.db`. One format on every client, so a file made by Make a backup and an online backup restore the same way, through the same checks.
  - **Whole saves, never rows.** A sync replaces everything on one side with the other side's file, as a file restore does. Two devices do not merge row by row. `docs/brief.md` (Stack) keeps row sync as a later choice.
  - **What "latest" means.** The time of the last change to a save, a deck, a run or a setting on the device. An upload carries that time, so the online save has it too. Section 6 says how the two are compared.
  - **The app asks before it replaces the device's saves.** Getting the online save asks in place, as a file restore does. An upload asks only when the online save holds changes this device never had.
  - **Manual first, automatic as a switch.** Sync is a button. Upload automatically is a switch on the same page, off by default. The app never replaces the device's saves on its own.
  - **How the two providers join.** A player signed in with one provider adds the other on the Saves page. The server never joins two identities by their email: it would have to store the email, and an email that a provider did not verify could take an account. Section 2 says what happens when the second identity already has an account.
  - **What the server knows.** The provider's name and the provider's id for each identity, and the online save. It stores no email, no name and no picture. The label the page shows ("Signed in with Google as ...") is sent to the device once at sign-in and kept there.
  - **Limits.** One online save for each account, with the one it replaced kept for a fixed time as a safety copy, a size limit for one file and a request rate limit. The numbers are constants in `accounts/limits.ts`.
  - **No encryption with a passphrase.** A passphrase is one more thing to ask and to lose. The files are private to the account, and `PRIVACY.md` says the server can read them.
  - **Deletion.** Delete account and online save is on the Saves page. It deletes every row and file at once.

## Open point for the user

- **Cost.** The Cloudflare free plan covers D1 and R2 at this project's size. The limits above hold it there.

## What must stay true

- With no sign-in, the app makes no request to `account.ringsplayer.app`. The existing request rules stand (`PRIVACY.md`, Network connections).
- Signed in, the app calls the account server only from the Saves page, and from the automatic upload when its switch is on.
- The session token is never in `user.db`, so no backup file holds it, and a restore cannot change who is signed in.
- Getting the online save runs `restoreBackup` unchanged: a file from the server is as untrusted as a file from a disk.
- Sign out removes the token from the device. It leaves the saves on the device and the online save.
- The app never replaces the device's saves without the player's answer, and never uploads over online changes the device never had without it.
- The save path does not change: an intent still writes synchronously to `user.db` (`.claude/rules/code-standards.md`, Saving). An upload never delays a tap.

## 1. The rule change in the docs

`docs/brief.md` says no accounts, no auth and no backend (Product, Non-goals and Stack). Rewrite those lines to the new rule, with the authority stamp: accounts for the online save only, signed in from Saves only, no server in the play loop. `docs/brief.md` (Persistence and shipping, and Screens) gains the online save. `docs/architecture.md` gains a section, Accounts, that names the Worker, the client module and the containment test. `PRIVACY.md` and `SECURITY.md` are rewritten in section 8, when the feature ships, so they never say more than a release does.

## 2. The account server

`accounts/` holds a Worker, tested with Vitest as `discord/worker.test.ts` is.

- **Sign-in.** The server does the OAuth exchange, so the provider's client secret is a Worker secret and no build holds one. Google asks for the `openid` and `email` scopes; Discord asks for `identify`. The email or the Discord name is read once for the label and not stored.
  - `GET /sign-in/<provider>?challenge=<hash>&return=<web|app|poll>` sends the browser to the provider, with a `state` that holds the challenge.
  - `GET /callback/<provider>` checks `state`, exchanges the code, finds or makes the account and stores a one-use grant under the challenge. It then goes back to the app (section 4).
  - `POST /session` takes the verifier whose hash is the challenge and answers with the session token and the label. The grant is deleted. This is PKCE between the app and this server, so a second app that sees the callback gets nothing.
- **Adding the second provider.** `GET /sign-in/<provider>` with a signed-in session's one-use link code adds that identity to the session's account. When the identity already has an account of its own, `POST /session` answers with both accounts' online saves (time and client) and joins nothing. The page then asks which online save to keep; `POST /account/join` moves the identity, keeps the chosen save, and deletes the other account.
- **The online save.** Each call needs the token, sent as `Authorization: Bearer`.
  - `GET /save` answers with its revision, the time of its last change, its size, the client that made it and the app version, or that there is none.
  - `PUT /save` replaces it. The request names the revision the device last synced with; the server refuses when the online save is at another revision, unless the request says the player chose to replace it. The server checks the size and the SQLite header, and keeps the replaced file as the safety copy.
  - `GET /save/file` answers with the file. `GET /save/previous` answers with the safety copy.
- **Account.** `DELETE /session` signs out. `DELETE /account` deletes the account, its identities, its sessions and its files.
- **Storage.** D1 tables `accounts`, `identities` (provider and provider id, each row naming one account), `sessions` (the token's hash, never the token) and `saves`. R2 holds each file under the account's id. A table for achievements is not made; section 9 says why.
- **Headers.** CORS allows the web app's origin and the desktop's `app://middle-earth-player`. No cookie is set. Request logs are off, as in `webapp/wrangler.toml`.
- **Deploy.** `pnpm accounts deploy --target test|production`, by the release workflow only, as `docs/releasing.md` (Web app) says for the web app. The OAuth secrets are secrets of the `release` environment.

The user makes the two OAuth apps (Google Cloud console, Discord developer portal) and the D1 database and R2 buckets. `docs/development.md` gains the steps.

## 3. The client module

`src/screens/account/` holds everything, as plain async functions over an `AccountIo` (the fetch, the token store, the browser opener), so tests run them with no network, as `phone-backup-run.ts` does with `PhoneIo`.

- `session.ts`: the state (signed out, signing in, signed in with its label, session ended) in a small store that only the Saves page subscribes to.
- `token-store`: the token's place on each client. The phone uses `expo-secure-store` (a new dependency, pinned). The web app and the desktop app use the origin's storage, outside the saves.
- `api.ts`: the calls of section 2, each with a time limit, each returning a result or the sentence to show.
- `latest.ts`: the comparison of section 6, a pure function.
- `sync-run.ts`: upload (flush the runs, `exportBackup`, `PUT /save`) and get (download, then the existing `restoreBackup` or `restoreKeepingWebRow`).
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

One new group, Online save, under Back up and Restore on both Saves pages (`phone-saves.native.tsx`, `web/backup-group.tsx`), built from the kit the page already uses (`SettingChoice`, `SecondaryButton`, `TextButton`, `AskInPlace`). `designer` and `ux` review it. `docs/design-system.md` (Settings) gains its words and test ids.

- **Signed out.** One row: the title Online save, a line that says what signing in does and what the server keeps, and two quiet buttons, Sign in with Google and Sign in with Discord.
- **Signed in.** The label, then two lines, one above the other: This device, with the time of its last change, and Online, with the time of its last change and the client that made it. The later one carries the word Latest, in text and not by colour alone. One button follows, whose label names what it does (section 6). Below: the Upload automatically switch, the other provider's button (Add Discord, or Add Google) until both are added, Sign out, and Delete account and online save, which asks in place.
- **Session ended.** The signed-out row, with one line that says the session ended.
- The Settings search finds the group ("account sign in online cloud google discord"). The Saves row on the first Settings page keeps its summary; it does not name the account.
- The file backup stays first on the page and works the same with or without an account.

## 6. Which save is the latest

The device keeps, outside `user.db`, the revision of the online save it last synced with. `latest.ts` compares the device's saves with the online save and gives one of five states. Each state has one line and at most one button.

| State | The page says | The button |
| --- | --- | --- |
| The same | Both are the same. | None. |
| The device changed since the last sync | This device is the latest. | Upload these saves. No question. |
| The online save changed since the last sync | The online save is the latest. | Get the online save. Asks in place: it replaces everything on this device. |
| Both changed since the last sync | Both changed; the line names the later one. | Two choices in place: keep this device's saves, or keep the online save. The later one is first and marked Latest. |
| No online save | Nothing is online yet. | Upload these saves. |

In the last state, while the account has one provider only, the page adds a line that names the other one: "If you signed in with Google before, sign in with Google." It is how a player who made two accounts finds the first one.

A device that never synced and has saves is in the fourth state when an online save exists, so a first sign-in on a second device never replaces anything without a choice. After a sync both sides hold the same file, and the device stores the new revision. The times are shown in the device's own time, with the date when it is not today.

## 7. Automatic upload

With the switch on, the app uploads when it leaves the foreground, only in the second state of section 6 (the device changed, the online save did not), and when the last upload is older than the interval in `src/screens/account/auto.ts`. In any other state it does nothing, so it never replaces changes from another device. A failed upload says nothing and is tried at the next leave. The web app has no reliable leave event for a long request, so there the upload runs when the Saves page or the app opens. The switch is stored on the device, outside the backup.

## 8. Privacy, security and release

- `PRIVACY.md` is rewritten where it says no accounts and no server: what signing in sends to Google or Discord, what the account server stores, that the server can read the online save, how long the safety copy is kept, and how to delete everything. The first paragraph says the app collects nothing from a player who does not sign in.
- `SECURITY.md` gains the account server: the token, the PKCE step, the CORS list, the restore checks, the desktop policy lines.
- The Google OAuth consent screen and the Discord app need the privacy policy's URL. The stores' forms that ask about accounts and data deletion (Google Play's data safety form, App Store privacy details) change with the first release that has the feature.
- `guide/questions.md` (Campaigns, saves and updates) gains the online save.
- `PRIVACY.md` (Installing) loses its TestFlight paragraph.
- The first release ships the account server to the test target, then to production before the app release that names it.

## 9. Ready for achievements and feats

Not built. When they exist, they are earned and stored on the device first, in `user.db`, so they work offline and with no account, and they are in every backup. An account then adds one thing: a copy on the server in a table beside `saves`. The server's account and session rows need no change for that, and the Saves page stays the only place to sign in. A screen that shows achievements reads the device's rows and never asks for an account.
