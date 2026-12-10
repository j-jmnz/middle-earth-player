# Plan: achievements and feats

The app records achievements and feats; the rules are in `docs/brief.md` (Feats), and the built parts are in `docs/architecture.md` (Run facts, Accounts). This plan holds the two sections still to do. No rule of play, save or golden changes.

## 7. The account's copy

Not built, and built only after the online save is live (`docs/phases/STATUS.md`, Standing decisions).

- **Server**: a `feats` table beside `saves` in `accounts/`, with one request to send the device's rows and get the account's. The server keeps the union and the earlier date; it never deletes a row but with the account.
- **Client**: the automatic upload and the Saves page's controls send and take the rows with the save, inside the files that `scripts/checks/account-contained.test.ts` allows. The Feats screen reads the device's rows and never names an account.
- **Docs in the same change**: `PRIVACY.md` (what the server stores), the Accounts section of `docs/architecture.md`, and the standing decision in `docs/phases/STATUS.md`, which says that an account is for the online save only.
- **Exit**: two devices that earned different feats both hold all of them after a sync, whichever save the player keeps.

## 8. A list for each campaign and cycle

Not built. After section 7, each campaign and cycle with no printed list gets a feat set of the app's own in the booklets' pattern: one twist for each scenario that suggests another deck or style, a few across its scenarios, and for a campaign the limits Faithful Company and No One Left Behind already name. The sets for Ered Mithrin and Dream-chaser are their printed lists. Each set is its own section of the Feats screen with its own seal, is closed when released, and follows the rules in `docs/brief.md` (Feats). A twist is written from the scenario's own cards and its file in `docs/scenarios/`, and each needs one fact at most. A scenario with a Nightmare deck may get a second twist that only its Nightmare cards make possible, in the Nightmare family's iron.
