# Phase status

Status is `not started`, `active`, or `completed`. This file keeps only what is current (`.claude/rules/docs-standards.md`).

## Rules

- A phase is a file in `docs/phases/` with its spec, dependencies and exit, and a row in the table below. If nothing is active, the only legal start is the lowest-numbered phase whose dependencies are completed.
- When you start a phase, set it to `active` with a one-line note. Do not mark the next phase active. More than one phase may be active only when their files say they can run beside each other.
- A phase is completed when its exit is green and `/reviewer` reports no blocks (one review round when `orchestrator` runs it: `.claude/agents/orchestrator.md`, One review round). A phase that changes `src/screens` or `src/play` also needs `/ux` to report no blocks. Then delete its row and its file; what is still open is fixed first.
- A scenario phase has an engine half and a screen half (`docs/agents/agent-brief.md`, Scenario procedure). When the engine half's exit is green and reviewed, write `engine done` in the note and leave the phase `active`. The phase is completed when both halves are.
- Current counts live in code: the engine version in `src/rules/engine/version.ts`, the playable scenarios in `src/campaign/playable.ts`, the printed lines no record owns in `src/effects/open-lines.ts` (`pnpm effects open`).

## Phases

No phase is open.

| Phase | Work | Status | Note |
| --- | --- | --- | --- |

## Open items

Open work that users filed is tracked as GitHub issues. Read the one for your task's area. An agent creates no issue and adds no line to one: it fixes an open item it finds (user instruction, 2026-11-25).

- Rules, engine, render, screens and data: #305.
- More undo opportunity: #165.

## Standing decisions
- Online play (`docs/plans/online-multiplayer.md`): on as a beta; four points wait for the user; open: the owner's contact address, the legal question, the update keys, the first release's setup. A relay orders a room's intents and runs no rule; hidden cards are not protected; only the asked seat moves; the room's log is the truth; every platform plays from the first step (user decision, 2026-12-13). Section 5 waits for the `expo-updates` check (user instruction, 2026-12-15).
- A gone table's Discord post is updated, never deleted (user, 2026-12-16; `docs/architecture.md`, Tables on Discord).
- A new room field or message needs a capability word (`docs/architecture.md`, Protocol).
- Statistics: the profile is worked out on the device; the server reads the games of an online save; a signed-out device sends a daily count signal (on, with a switch) and shares games only after Share my games; signed-in players see no sheet; no public page (user, 2026-12-14; `docs/architecture.md`, Statistics).
- An account exists for the online save and for the copy of the earned feats, and sign-in is on Settings, Saves and the places online play needs one (user, 2026-12-08; user review, 2026-12-10; `docs/brief.md`, Product). A linked Discord sign-in lets the player post a feat to the project's server on a tap; the server keeps one row for each post (user review, 2026-12-10; `docs/discord-issues.md`, Feat posts). The group stays hidden until `ACCOUNT_SERVER_LIVE` is true (`docs/releasing.md`, Account server).
- On Dark, a feat's picture has no seat: a thin bone edge follows its broken outline, on a dark sheet; Light keeps the seat and the parchment sheet (user, 2026-12-10; `docs/design-system-feats.md`, The picture and its seat).
- The lists for each campaign are open in `docs/plans/achievements-and-feats.md`.
- A scenario has a `-lost` save fixture and no `-won` one; no agent searches for a won game, and `--won` and `--search` run only when the user asks (user, 2026-11-22; `docs/architecture.md`, Tests).
- The nine MEC109 cards use the older printing's scans.
- Small phones (user, 2026-12-22): 320x568 is the smallest window and 568x320 the smallest table; no text under 11 pt, with Small still the default. Not built: History and Feats as icons, Sort inside Filter, a start button on the campaign path, the briefing's 210 pt scene, and the table's stat strip, with Full cards still its default.
- Every Rules Reference action window opens; Responses are offered as soon as their trigger resolves; deckbuilding follows the Rules Reference (one to three heroes, no sphere match on save) (user, 2026-10-25).
- An event with no record cannot be played (`rr.triggered-ability`) (user, 2026-10-26).
- Every deck-legal player card is automated (user, 2026-10-26), Messenger of the King included; RingsDB's `(MotK)` hero stand-ins (`MotKA`) stay out of the pool and import as their ally (user, 2026-11-16).
- The player deck stays hidden; the two-handed peek shows the whole seat (user, 2026-10-26).
- Back order on the table is spotlight, scrub, peek, then the rest (user, 2026-10-27).
- Pinned RevCore encounter scans that are 2010/2012 Core Set printings are accepted where the text matches (user, 2026-10-27).
- The table is landscape only; only a tablet (shortest side 600 pt) rotates other routes (user, 2026-10-28).
- The hand scrub starts after a 150 ms hold and shows a fanned risen hand; the card preview has no Close (user, 2026-10-28).
- In Daylight, gold is a bronze with a cream `onGold` (user, 2026-10-28).
- The quest meter (the command column's head) shows only in the Quest phase (user, 2026-11-03).
- The victory display is a fanned pile at staging's right end, shown only while a card is in it; card lists show each card's picture on night (user, 2026-11-03).
- The combat spotlight stage is always dark, a lone attack runs about 2.2 s, and a destroyed target burns (user, 2026-10-29).
- Page art has no hard edges: it fades to black or into the fog; framed tiles and panels keep theirs (user, 2026-10-30).
- The screen reader path is independent of ordinary play: with no phone screen reader on, nothing drawn, touched, heard or timed changes; new reader behaviour is gated on `useReaderMode()`, which the Show the table as a list setting set to On also turns on (user, 2026-11-05, 2026-11-07).
- The Black Gate Opens ends when the last player is eliminated, runs 146074's Resolution and unlocks Mount Doom; no other loss writes anything (user, 2026-11-12).
- A reading no ruling, rule span or agreed community answer settles takes the agent's recommendation, recorded in its box's file in `docs/scenarios/` (or `docs/brief.md`) as "agent recommendation (no ruling found)"; it is not an open item (user, 2026-11-12).
- One scenario pipeline; no more A/B tests (user decision, 2026-11-08). The procedure is in `docs/agents/agent-brief.md` (Scenario procedure).
- An open game is never dropped by the app: after an update the player chooses Continue (from the saved table, checked against the engine) or Restart (user decision, 2026-11-11).
- Desktop builds are unsigned: Windows Authenticode is an optional step behind secrets and macOS notarization is not wired (user decision, 2026-11-16; `docs/releasing.md`, Signing).
- The desktop origin and profile folder never change after the first release (user decision, 2026-11-16; `docs/agents/release-standards.md`, Tags and releases).
- The desktop and web work never changes phone or iPad code or the Android and iOS bundles (user instruction, 2026-11-16; `docs/architecture.md`, Screens).
- The app may go online for the RingsDB deck import and a daily update check (on by default, a switch in Settings), and for nothing else (user decision, 2026-11-17; `docs/architecture.md`, Update check).
- Saves stay synchronous on desktop and web, as on the phone; the web waits for the database on a clock deadline, not a spin count (user instruction, 2026-11-16; `src/screens/data/web/sync-wait.ts`).
- The web app's origin `https://ringsplayer.app` never changes after the first release, and only `release.yml` deploys the public site, for the highest released version (user decisions, 2026-11-23, 2026-12-01; `docs/releasing.md`, Web app).
- The web app has no test meter, probe, debug address parameter or log endpoint (user instruction, 2026-12-01).
- Nothing is released until every client is green: phones, every desktop leg and the web app's build and smoke (user instruction, 2026-12-09; `docs/agents/release-standards.md`, Tags and releases).
