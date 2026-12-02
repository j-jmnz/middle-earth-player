# Releasing

Rules (branches, versions, tags, notes, who may release): `docs/agents/release-standards.md`. Every release goes on the Releases page: an APK for Android, an IPA that players sign with their own Apple ID through SideStore or AltStore, and desktop installers for Windows, macOS and Linux, and the web app deploys to `https://ringsplayer.app` (Web app). TestFlight is optional and runs only while its Apple setup is in place (user decision, 2026-11-06).

## Start a release

Run `.github/workflows/release.yml` by hand on `main` or a `release/v<major>.<minor>` branch. Inputs:

- `bump`: `auto` (default) reads the commits since the last tag; `patch`, `minor` or `major` forces it.
- `dry_run`: `true` (default) builds and checks only, keeping the APK, the IPA and the desktop installers as artifacts for 14 days; `false` tags, publishes and uploads to TestFlight if set up.
- `add_desktop_from_run`: empty (default) for a release. A run id makes the run do only the `add-desktop` job (Add the desktop app to a release); `bump` and `dry_run` are then ignored.

Ways to start it:

- GitHub: Actions, release, Run workflow, then pick the branch and inputs.
- GitHub CLI: `gh workflow run release.yml --ref main -f bump=auto -f dry_run=false`, then `gh run watch`.
- GitHub MCP tools: `actions_run_trigger` with `method: run_workflow`, `workflow_id: release.yml`, `ref: main` and `inputs: { bump: "auto", dry_run: "false" }`. Follow it with `actions_list` and `actions_get`; read failed jobs with `get_job_logs`; the result is at `get_latest_release`.

Preview with `git fetch --tags && pnpm release plan --dry-run` (prints the tag and notes, changes nothing). A dry run on another branch only warns, so pipeline changes can be tried before merging; `workflow_dispatch` needs the workflow file on `main` first.

## Jobs

1. `plan` runs `pnpm release plan` (`scripts/release/plan.ts`) with no dependencies installed, as `test.yml`'s `release-plan` job does on every pull request: it finds the last tag reachable from the commit, reads the commits since, and works out the next tag (`scripts/release/version.ts`). It fails when nothing but `repo` commits came in, when the branch may not cut that version, when the tag exists or the commit is already released, and, outside a dry run, when the Android key is missing. It turns TestFlight on only when all four Apple settings are present, and warns when some are. The planned notes go to the run's summary. Under Before you update they name the scenarios whose open games the release can reach: those whose golden checks changed since the last tag, and those `ENGINE_CHANGES` (`src/rules/engine/version.ts`) names after its engine version (`scripts/release/reach.ts`).
2. `checks` runs `test.yml` on the same commit: `data check`, lint, typecheck, the full test suite and the release plan. Its `desktop-smoke` job is skipped here, so a desktop failure cannot hold back the phone builds through `checks`; the `desktop` legs launch the packed app instead.
3. `assets` packs once for every build (`.github/actions/pack-assets` runs `pnpm assets`: `assets catalog`, `assets booklets` and `assets scans`, which fetch each pinned file and check its sha256) and hands them on as the `assets` artifact. A download that drops, times out, gets a 429 or 5xx, or comes back with bytes that are not at the pin (Google Drive's quota page) is tried again; any other failure stops the pack at once. `assets/scans` is cached between runs so unchanged pictures are not fetched again, and a failed pack saves what it finished, so a rerun fetches only the rest.
4. `android`, `ios`, `web` and the `desktop` legs start with the checks and the `assets` job. Each installs and restores its build caches (Caches) while the assets are packed (`android` and `ios` also generate their native project), then waits (`.github/scripts/wait-for-artifact.sh`) until the artifact it builds from exists: `assets` for `android`, `ios` and `web`, `web-dist` for `desktop`. It fails there if the job that makes the artifact ended without it. Every job has a timeout, so a hung step cannot hold the one-release queue. `android` and `ios` set `APP_VERSION`, which `app.config.js` turns into the version and the build number (`versionCode` on Android, `CFBundleVersion` on iOS). Every job that installs but is not `desktop` sets `ELECTRON_SKIP_BINARY_DOWNLOAD`, so Electron's binary (about 110 MB) is downloaded only where it is used.
   - `android` generates `android/` with `expo prebuild` and runs `./gradlew assembleRelease` for `arm64-v8a`, signed with the release key. The NDK React Native pins and CMake are installed in the background while the job installs and generates, rather than by Gradle while it configures. It checks the signature with `apksigner`, fails when the certificate is not `ANDROID_CERT_SHA256` (Android key), refuses an APK over GitHub's 2 GiB asset limit, and uploads the APK (`middle-earth-player.apk`), its `.sha256` and the certificate fingerprint as the `android` artifact.
   - `ios` runs on the Xcode 27 runner image (`xcode-27`) with its latest stable Xcode: `expo prebuild --platform ios`, then one `xcodebuild archive`. The job fails when the app's SDK (`DTSDKName`) is older than iOS 27.1 (`MIN_IOS_SDK`): iOS runs an app built with an older SDK letterboxed on a folding iPhone's inner screen, in a window that ignores the table's landscape lock. Its app, zipped in `Payload/`, is `middle-earth-player.ipa`, uploaded with its `.sha256` as the `ios` artifact; it is unsigned, since SideStore and AltStore sign it on the player's device. The IPA must stay under the 2 GiB asset limit too. With TestFlight set up, the archive is signed automatically through the App Store Connect API key and also exported for App Store Connect, as the `testflight` artifact.
   - `web` (ubuntu) exports the web build once with `EXPO_PUBLIC_DESKTOP=1` and `APP_VERSION` (`pnpm desktop build --skip-assets`, after `pnpm assets canvaskit pdfjs` copies CanvasKit's wasm and pdf.js, which the `assets` artifact does not carry) and uploads it as `web-dist`. The export is the same on every OS, so it is built once.
   - `desktop` runs on ubuntu, macOS and Windows (a matrix, `fail-fast` off) beside `web`, so its runner queue, install and Electron download overlap the export. The Windows leg checks out with LF line ends, so its cache keys carry the same lockfile hash as the other jobs'. Each leg restores the Electron caches (Caches), installs, fetches the Electron binary, and on Linux installs Electron's system libraries and xvfb only when the runner image lacks them (`.github/scripts/linux-browser-deps.sh`; Playwright's `install-deps` otherwise only adds fonts, for minutes). It then waits for `web-dist`, downloads it into `desktop/build/web`, and runs `pnpm desktop pack --skip-build`: that OS's installers (`desktop/electron-builder.yml` names the targets), named `middle-earth-player-<os>-<arch>.<ext>`. `pnpm desktop stage` (`scripts/desktop/stage.ts`) fails unless every installer of that OS exists, refuses one over GitHub's 2 GiB asset limit and writes a `.sha256` beside each, hashing in Node so no OS needs `sha256sum` or `shasum`. Then `pnpm desktop smoke --app <packed app> --require-bundle --expect-version <version>` launches the packed app (the AppImage on Linux under xvfb, the unpacked app on Windows and macOS) and fails unless it reports the tag's version (not checked on the AppImage, which carries its `app.asar` inside the image), is cross-origin isolated, loads a card picture and a booklet page from its own bundle and makes no request off `app://`. A packed app has no seeded export, so the table and relaunch checks run in `test.yml`'s `desktop-smoke` job on every pull request instead. The installers upload as `desktop-linux`, `desktop-macos` and `desktop-windows`.
   - `webapp` (ubuntu) starts beside `web`, restores its own Metro cache (`metro-webapp-`), installs Chromium and Playwright's WebKit while the assets are packed, waits for `assets`, and exports the web app twice (`pnpm webapp build --skip-assets`, and with `--e2e` for the seeded copy the smoke plays). It runs `pnpm webapp smoke --dir webapp/build/web-e2e --require-seed` in Chromium and in WebKit, then uploads the export as `webapp-dist` (three days). A dry run on `main` or a `release/*` branch with the Cloudflare secrets then deploys that build to the test site and loads it in both browsers (Web app). It never touches the public site.
5. `publish` (not on a dry run) needs the checks, the `assets` job and the Android and iOS builds to have succeeded, and does not need the desktop build (or the `web` export under it), nor the web app jobs (`docs/agents/release-standards.md`, Tags and releases). Its `if` says so (`!cancelled()` and a success test for each of those jobs, none for `desktop`). It downloads the desktop artifacts and passes `--desktop` only when the `desktop` job succeeded; otherwise it passes `--desktop-missing`, the release attaches no desktop file and the notes say the desktop app is not part of that release. `cleanup` runs after any outcome (`!cancelled()`). It plans again with `--expect` (so the tag cannot have moved), writes the notes with the APK's, the IPA's and (when built) every desktop file's SHA-256 and the APK's signing certificate fingerprint (`--desktop <file>`, repeated), writes the SideStore and AltStore source (`pnpm release source`, `scripts/release/sideload-source.ts`), and runs `gh release create`, which makes the tag on the built commit and attaches the APK, the IPA, the desktop installers, their `.sha256` files and `source.json`. Players add the source once, at `https://github.com/j-jmnz/middle-earth-player/releases/latest/download/source.json`; GitHub sends that URL to the newest release's file, so SideStore and AltStore offer each release as an update. A patch from a release branch is not marked Latest. Then it comments on every issue the release's commits name and closes the ones they settle (Issue comments), and last it updates the installs count (Installs count); both steps may fail without failing the release. On a rerun that finds the tag already made, it does not plan or release again: it adds the desktop app to that release (Add the desktop app to a release), and fails when the desktop build did not finish this time either.
6. `testflight` (only with TestFlight set up) follows `publish` and runs whenever `publish` succeeded and made the release (not when it only added the desktop app), even when the desktop build failed (its `if` names `needs.publish.result`, since the implicit `success()` would skip it). fastlane's `pilot` uploads the IPA, waits for Apple to process it, sets What to Test from the release notes, and gives the build to the external TestFlight group, which sends the first build of each version to Apple's Beta App Review (usually within a day). Testers get the build when the review passes.
7. `webapp-deploy` (not on a dry run, and only when `plan` found both Cloudflare secrets) follows `publish` and `webapp`: it runs when both succeeded, so the public site never runs a version that was not released. It deploys only the highest released version: `pnpm webapp gate --tag <tag>` (`scripts/webapp/deploy-gate.ts`, `isHighestRelease` in `scripts/release/version.ts`) compares the tag with every released tag, so a patch cut from a `release/*` branch after `main` shipped a higher version, and a rerun of an older release's deploy, skip the deploy and say so in the run summary and in the notes (`mark-webapp.sh skipped`). Otherwise it downloads `webapp-dist` (the build that was checked: a rebuild takes longer than the download and would deploy bytes nobody checked), runs `pnpm webapp deploy --target production` and then `pnpm webapp smoke --url https://ringsplayer.app` in Chromium and WebKit. Nothing waits for it. When the `webapp` build or this job fails or is cancelled, the release stands and the `webapp-notes` job runs `.github/scripts/mark-webapp.sh failed`, which puts a line above the notes saying the web app was not updated; the next release deploys it and takes the line away. A re-run of the failed job works only while no newer release exists (the `webapp-dist` artifact lasts three days); once one does, the gate skips it and the next release deploys.
8. `cleanup` follows every build and the `assets` job, the `webapp` job included, on dry runs too, and deletes the cache entries their keys replaced (Caches).

One release runs at a time; a second start waits.

## Add the desktop app to a release

A release whose desktop build was cancelled or failed goes out without the desktop app, and its notes say so. `.github/scripts/add-desktop.sh` adds it later from a desktop build of the same run: it writes the notes again with every desktop file's SHA-256 (`pnpm release plan --released <tag>`, on the released commit), uploads the installers, their `.sha256` files and a new `source.json` over the old ones (`gh release upload --clobber`), and replaces the notes. It needs all three OSes' installers; it changes nothing when one is missing. A short note added by hand above the notes is lost, so add it again. Two ways run it:

- Re-run the failed jobs of the release run. The `desktop` legs build again, and `publish` finds the tag and adds the desktop app instead of releasing. This works for runs started from a commit that has this step; a rerun always uses the workflow of its first attempt.
- Start release.yml on `main` with `add_desktop_from_run` set to the release run's id, once a later attempt of that run has built every desktop leg (the run's artifacts last 14 days). Only the `add-desktop` job runs: it checks out the run's commit, takes the release scripts from `main`, downloads the run's `android`, `ios` and `desktop-*` artifacts and runs the script. Nothing is built or tagged. Use it for a run whose rerun cannot add the files.

## Issue comments

An issue stays open when its pull request merges and is closed by the release that ships it (user instruction, 2026-11-20). So a commit names the issue it finishes as `Settles #<n>`, not with a GitHub closing keyword (`Closes`, `Fixes`, `Resolves`), which would close it at the merge; `pnpm commit:check` refuses those in commit bodies and in a pull request's description (`docs/agents/issue-standards.md`, Finish).

After the release is out, `publish` comments on each issue that a commit since the last tag names in a `Settles` or `Refs` line (`.github/scripts/comment-issues.sh`, with the text from `pnpm release issues`, `scripts/release/issue-comments.ts`), then closes each settled issue as completed. A `Refs` issue stays open. The comment links the release and lists the lines of the notes that name the issue: "Fixed in" when a `fix` settles it, "Released in" when another type settles it, and "Work on this issue is in" for a `Refs` line. A hidden marker names the tag, so a rerun of `publish` (one that adds the desktop app included) posts only the comments that are missing and closes what is still open. A locked or deleted issue only warns. The job needs `issues: write`. The Discord bot posts nothing for a close by the release workflow, since its release post already says the fix is out (`docs/discord-issues.md`, Issue updates).

## Installs count

The README's installs badge reads `installs.json`, a shields.io endpoint file on the `stats` branch. `.github/scripts/publish-installs.sh` writes it: it counts the downloads of every installer on every release (the APK, the IPA and the desktop installers, not the `.sha256` files or `source.json`, which SideStore and AltStore fetch on each update check) with `pnpm release installs` (`scripts/release/installs.ts`), and force-pushes the file as the branch's one orphan commit. `release.yml`'s `publish` job runs it after each release. `.github/workflows/installs.yml` runs it alone, from the Actions tab or with `gh workflow run installs.yml --ref main`, to refresh the count between releases.

## Caches

Each build restores what an earlier run built, so most releases compile only what changed. `release.yml` keeps these, each restored by its key or, when the key has no entry, by the newest entry under the key's prefix, and saved under the key when it was not an exact hit:

| Cache | Job | Key | Holds |
| --- | --- | --- | --- |
| `node-cache-<os>-<arch>-pnpm-` | every job that installs, `test.yml`'s too, `desktop` on all three OSes | lockfile | The pnpm store, under setup-node's key, so `test.yml` and `release.yml` share entries; pruned before it is saved (`.github/actions/install`). |
| `metro-web-` | `web` | lockfile, `babel.config.js`, `metro.config.js`, commit | The Metro transforms of the desktop's web export, as the native builds keep theirs (`.github/actions/metro-cache`). The web build inlines the public app config, version included, into the files that read `process.env.APP_MANIFEST` (expo-constants), so those transforms vary on a hash of that config (`scripts/metro/vary-app-manifest.cjs`); without it, an export kept the version of the build that first filled the cache. |
| `metro-webapp-` | `webapp` | lockfile, `babel.config.js`, `metro.config.js`, commit | The Metro transforms of the web app's export and its seeded copy (a file that inlines the seed variable varies on it). |
| `desktop-electron-<os>-` | `desktop` | lockfile | The Electron binary and electron-builder's tools (`electron_config_cache`, which `pnpm desktop pack` also hands electron-builder, and `ELECTRON_BUILDER_CACHE`), restored before the install, which would otherwise download Electron. |
| `scans-<os>-` | `assets` | `data/sources.json` and the packing code | The packed card pictures (`.github/actions/pack-assets`). |
| `ccache-android-` | `android` | lockfile | ccache's compiled C and C++ of every native module, at most 1 GB; CMake launches the compilers through it. |
| `xcode-cas-<Xcode build>-` | `ios` | lockfile | Xcode's compilation cache (`COMPILATION_CACHE_ENABLE_CACHING`, `DerivedData/CompilationCache.noindex`): the compiled C, C++, Objective-C and Swift of every target. ccache cannot cache Xcode's explicit-module compiles. |
| `gradle-modules-` | `android` | lockfile | Gradle's downloaded dependencies (`caches/modules-2`) and the Gradle distribution. |
| `pods-` | `ios` | lockfile | The CocoaPods download cache and React Native's prebuilt core, dependencies and Hermes. |
| `metro-android-`, `metro-ios-` | `android`, `ios` | lockfile, `babel.config.js`, `metro.config.js`, commit | The Metro transforms the last build used. `.github/actions/metro-cache` names the key, restores the entry under the runner's temp folder and sets `EXPO_METRO_CACHE_RESTORE_DIR` and `EXPO_METRO_CACHE_OUTPUT_DIR` (read by `@expo/metro-config`); the job saves the output folder after its bundle. |

The Android build prints ccache's hit rate after it compiles, the iOS build the size of its compilation cache. A release from `main` reads only `main`'s entries; a dry run from another branch can read them but writes its own. The caches share the repository's 10 GB, and GitHub drops the least recently used entry beyond it, and any entry unused for 7 days.

Stale entries are deleted as they are replaced:

- `release.yml`'s `cleanup` job (`.github/scripts/prune-caches.sh`) deletes, on the run's own branch, every entry of the families above whose key the run did not use, once the key that replaces it exists, and every entry under a name the workflow no longer saves. It lists what it deleted in the run's summary.
- `.github/workflows/pull-request-caches.yml` deletes a pull request's own entries (`refs/pull/<number>/merge`) when it closes.

Deleting an entry by hand (Actions, Caches) is safe too: the next run is as slow as one without it and saves it again.

## Signing

A release needs the Android key; `plan` refuses without it. The IPA needs no project signing; the Apple setup is only for TestFlight. Agents cannot create or read these secrets. Add them to the `release` environment (Release environment), and keep the originals in a password manager. Never commit a key (`.gitignore` refuses `*.jks`, `*.p8`, `*.p12`).

### Release environment

The signing secrets and the asset mirror's secrets live in an environment named `release`, not among the repository secrets: a repository secret can be read by a run of any branch, so a branch that changes a workflow could print it. The owner sets it up once, under Settings, Environments:

1. Make the environment `release`.
2. Under Deployment branches and tags, choose Selected branches and tags, and add the branch rules `main` and `release/*`.
3. Add every secret of this section (`ANDROID_*`, `APP_STORE_CONNECT_*`, `WINDOWS_CERT_*`, `R2_*`) as an environment secret, then delete the repository secrets of the same names. The variables (`APPLE_TEAM_ID`, `ANDROID_CERT_SHA256`, `TESTFLIGHT_URL`, `TESTFLIGHT_GROUP`, `R2_BUCKET`) are not secret and can stay repository variables.

Each job that reads one of those secrets names the environment when it runs on `main` or a `release/*` branch, in `release.yml`, `mirror.yml` and `showcase.yml` alike (`scripts/checks/release-trigger.test.ts` fails for a job that reads a secret without it). On any other branch they name no environment, so a dry run there finds no secret: it signs the APK with the debug key, skips TestFlight and packs from the sources. A secret left among the repository secrets still reaches every branch, so step 3's delete is what closes the gap.

### Desktop signing (optional)

The installers are unsigned, like the IPA: Windows shows SmartScreen and macOS asks the player to right-click and choose Open (the app is ad-hoc signed so Apple silicon runs it). Only Windows has an optional step, off unless both secrets exist: `WINDOWS_CERT_BASE64` (an Authenticode `.pfx`, base64) and `WINDOWS_CERT_PASSWORD`, which the Windows leg's pack step (only that step) gives electron-builder as `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`. `plan`'s Signing step reports it as `desktop_signed`: with one secret set it warns and the installer ships unsigned, and with both the release notes say the Windows installer is signed instead of warning of SmartScreen. macOS notarization is not wired: it needs a Developer ID certificate and a change to `desktop/electron-builder.yml`'s `mac` block, and a release that adds it changes this section.

### Android key

Android updates in place only when both builds share a key, so one key signs every release permanently. Losing it forces players to uninstall, losing their saves. The owner creates it once:

```bash
keytool -genkeypair -v -keystore middle-earth-player-release.jks -alias release \
  -keyalg RSA -keysize 4096 -validity 36500
base64 -w0 middle-earth-player-release.jks > keystore.b64
```

Secrets: `ANDROID_KEYSTORE_BASE64` (the contents of `keystore.b64`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`release`) and `ANDROID_KEY_PASSWORD`. Delete `keystore.b64` afterwards. Without them, or on a branch the `release` environment does not allow, a dry run signs with the debug key and says so.

After the first release, set the variable `ANDROID_CERT_SHA256` to the certificate fingerprint the `android` job printed (also in the release notes). From then on a build signed with any other key fails before it is published, since players could not update over the last release. Until it is set, each signed build warns with the value to use.

### Asset mirror secrets

Optional for the pictures and the PDFs, needed for the sound effects and the music. With them, the `assets` job reads the card pictures and PDFs from the asset mirror before their sources and pushes what it had to fetch, and packs the sound effects and the music, which only the mirror holds (`docs/development.md`, Asset mirror); without them a release's phone builds and desktop installers carry no sound and no music. Secrets: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, from an R2 token with Object Read & Write on the bucket only; the bucket name goes in the variable `R2_BUCKET` (a secret of that name works too). The showcase workflow's pack uses the same ones. Without them the job reads the sources, and a failed push only warns.

### TestFlight (optional)

Needs a paid Apple Developer Program membership. Each version goes through Beta App Review, which applies the App Review Guidelines (intellectual property included) and can refuse a build. The GitHub release does not wait for it; a refusal only means TestFlight testers miss that release. One-time setup by the owner:

1. In the developer account, register the bundle id `com.middleearth.player`. In App Store Connect, create the app with that bundle id.
2. In App Store Connect, Users and Access, Integrations, make an App Store Connect API key with the Admin role (so Xcode can make the distribution certificate and profile itself), and download its `.p8` once.
3. In the app's TestFlight tab, fill in the Test Information (beta description, feedback email, contact for Beta App Review), make an external group named `Players`, and turn on its public link. In App Information, set the Privacy Policy URL to `https://github.com/j-jmnz/middle-earth-player/blob/main/PRIVACY.md`, the page Settings, About links to.
4. Secrets: `APP_STORE_CONNECT_KEY_BASE64` (`base64 -i AuthKey_<id>.p8`), `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`. Variables: `APPLE_TEAM_ID` (the ten-character team id), `TESTFLIGHT_URL` (the group's public link, which the notes give players while it is set) and, for a group with another name, `TESTFLIGHT_GROUP`.

To turn TestFlight off, delete `APPLE_TEAM_ID` and `TESTFLIGHT_URL`; the next release skips the job and its notes leave the link out.

`app.json` declares that the app uses no non-exempt encryption (`ITSAppUsesNonExemptEncryption`), so App Store Connect asks no export compliance question per build.

## Web app

The web app is the desktop's export served from `https://ringsplayer.app` by a Cloudflare Worker with static assets and an R2 bucket (`docs/architecture.md`, Web app; `webapp/wrangler.toml`). `release.yml` is the only thing that deploys the public site, and only for a release; the origin never changes (`docs/agents/release-standards.md`, Tags and releases). The jobs are `webapp` and `webapp-deploy` (Jobs); neither is in `publish`'s needs, so a failed web app leaves the APK, the IPA and the desktop files as they are.

- **Without the secrets** (a branch the `release` environment does not allow, or none set) the `webapp` job builds and checks the export locally and says so; a release then warns in `plan` and does not update the site.
- **A dry run with the secrets** deploys the same build to the test site: the default environment of `wrangler.toml`, a `workers.dev` name, and the bucket `ringsplayer-files-test`. The job loads that address in Chromium and WebKit (`pnpm webapp smoke --url <address>`), so Cloudflare's handling of `_headers`, the Worker and the bucket is proved before a release. The test site is another origin than the permanent one: its saves are not the players'.
- **A release** deploys the checked build after `publish`: `pnpm webapp deploy --target production` stores each file over the asset limit in `ringsplayer-files` by its SHA-256 (it reads the object first and skips one that is there), then runs `wrangler deploy --env production`. Wrangler is `pnpm dlx wrangler@<WRANGLER_VERSION>` (`scripts/webapp/wrangler.ts`), an exact version and not a dependency, since its tree includes the Workers runtime and no other job needs it. Try a new version with `pnpm webapp deploy --target test --dry-run`, which builds the Worker and checks `wrangler.toml` and needs no secret. Wrangler sends no usage data (`WRANGLER_SEND_METRICS=false`).
- **Booklets.** The Dream-chaser booklet is over Cloudflare's 25 MiB for a static asset, so the Worker answers it from the bucket. The service worker keeps a booklet whole after its first range (`BOOKLET_FILL_LIMIT`), at the cost of one more download of the file.
- **WebKit** is Playwright's build of Safari's engine, run on a Linux runner: it catches a header or API Chromium accepts and Safari refuses, and it is not iOS. The device checks (an iPhone and an iPad, in Safari and from the Home Screen) stay the owner's before the first public release. A check that fails only because of Playwright's build goes into `WEBKIT_SKIPS` (`scripts/webapp/smoke-args.ts`) with its reason.

The owner sets this up once:

1. Add the zone `ringsplayer.app` to the Cloudflare account that will host the site (Registrar or DNS). The Worker's custom domain creates its record.
2. Create two R2 buckets in that account, `ringsplayer-files` (production) and `ringsplayer-files-test` (test site), both private, with no public access and no custom domain. They are not the asset mirror's bucket (Asset mirror secrets).
3. Create an API token (My Profile, API Tokens, Create Custom Token) with these permissions and no more: Account, Workers Scripts, Edit; Account, Workers R2 Storage, Edit; Zone, Workers Routes, Edit; Zone, Zone, Read; Zone, DNS, Edit (the custom domain's record); Account, Account Settings, Read (Wrangler reads the account's `workers.dev` name). Limit Account Resources to this account and Zone Resources to `ringsplayer.app`. The token cannot be limited to two buckets: a token with R2 edit reaches every bucket of the account, so use an account that holds no other bucket, or accept that.
4. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (the account's id, on its overview page) as secrets of the `release` environment (Release environment). With one of them, `plan` warns and the web app is built and checked but not deployed.
5. For a first deploy by hand of the test site, the same two values in a shell run `pnpm webapp build` and `pnpm webapp deploy --target test` once; it prints the address.

For the first public release: run a dry run on `main` and read the `webapp` job (both browsers green on the seeded export and on the test site; the test site's address is in the log of `Deploy to the test site`), repeat the device checks on that address, then start the release and read `webapp-deploy`.

## Installing

The players' guide is `guide/install.md`; keep it in line with what the pipeline ships. The generated notes carry a Windows, a Mac and a Linux line (`scripts/release/notes.ts`) that say the builds are unsigned. While TestFlight is on, its 90-day expiry means a release at least every 90 days (`docs/agents/release-standards.md`, Tags and releases).

## Troubleshooting

- `plan` says only `repo` commits came in: run again with `bump: patch` if the change should ship.
- `plan` says the tag exists or the commit is released: nothing to do, or a tag was made by hand; do not delete it (`docs/agents/release-standards.md`, Tags and releases).
- `plan` says the Android key is missing: add its secrets (Signing, Android key). A warning that the Apple signing is partly set up means TestFlight was skipped: add the rest or remove what is there.
- `checks` fails: fix it on `main` through a pull request and start again. Nothing was tagged.
- `assets` fails packing pictures after its retries: a pinned file moved or changed upstream, or Google Drive is still answering its quota page (run the workflow again later); `pnpm data sync scans pictures` moves the pins (CLAUDE.md, Data).
- `android` or `ios` fails its build: a Gradle failure after an Expo or React Native upgrade usually wants another Java version in the `setup-java` step; an Xcode failure, another `xcode-version`.
- `ios` fails signing (TestFlight on): the API key lacks the Admin role, the team id is wrong, or the bundle id is not registered to that team. Remove `APPLE_TEAM_ID` to release without TestFlight meanwhile.
- `publish` fails: re-run the failed jobs. The tag is made with the release, in one call, so a failed publish leaves neither.
- A `desktop` leg shows cancelled with no steps: GitHub found no runner for it in time (macOS runners are the scarcest). The release goes out without the desktop app; re-run the failed jobs, then add it (Add the desktop app to a release).
- `testflight` fails after the release is published, or Beta App Review refuses the build: the GitHub release and its IPA stand. For a failed upload, re-run that job alone; it reads its IPA and the notes from the run's artifacts. Apple refuses a build number it already has, so a release whose upload succeeded is not uploaded again.
- `webapp` fails at the smoke in Chromium: read the failed check's line; `pnpm webapp build --e2e` and `pnpm webapp smoke --verbose` reproduce it. A failure only in WebKit that is Playwright's build and not Safari goes into `WEBKIT_SKIPS` with its reason; any other is a bug to fix.
- `webapp` finds the export unseeded (`--require-seed`): a stale Metro transform left the seed route out. Delete the `metro-webapp-` cache entries (Actions, Caches) and run again.
- `Deploy to the test site` or `webapp-deploy` fails with an authentication error: the token lacks one of the permissions above, or the account id is not the token's account. A failure naming the bucket means it was not created, or has another name than `webapp/wrangler.toml`.
- The public smoke shows the screen `browser-cannot-run`: the site was served without the isolation headers, which is a failed deploy; read `_headers` in `webapp-dist` and the Worker's answer for `/_expo/big-files.json`.
- `webapp-deploy` fails after the release is out: the release stands and its notes say the web app was not updated. The next release deploys the web app. A re-run of the job is skipped once a newer release exists (Jobs, `webapp-deploy`).
