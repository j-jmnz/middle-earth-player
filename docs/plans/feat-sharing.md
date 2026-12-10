# Plan: share feats and achievements

A player shares an earned feat or a ticked achievement as a card, as plain text, or as a post in the project's Discord server, and a member of that server reads their own feats with a slash command. None of it is built. The rules of a feat are in `docs/brief.md` (Feats); the screens are in `docs/design-system-feats.md`. The user approved the steps, the rule changes and the open points below (user review, 2026-12-10). No rule of play, save or golden changes.

## Rules of a share

- **The player starts every share.** The app never asks for one, gives nothing for one and shows no count of them.
- **Only an earned feat or a ticked achievement has a Share button.**
- **A share picture and Copy text send nothing.** The device makes them.
- **No card art.** A card and a post show the feat's own picture and text: names of feats, scenarios and heroes.
- **A printed achievement** is quoted with its printed name and line and names its list. No card or post calls it a feat.
- **A feat that many games earned** (the Slayer family, A Hundred Victories) shows the feat only, with no scenario, heroes or game line.
- **Heroes are shown by name**, fan-made heroes too (user review, 2026-12-10). How a fan-made name is marked follows `docs/design-system.md` (Fan-made content).

## Rule changes

Each is written into its document in the step that builds it (user instructions, 2026-12-10).

- **Counts.** `docs/brief.md` (Feats) keeps counts inside the Feats screen. A family's count also shows where the player asks for it: on a family card the player shares, and in the player's own `/feats` reply. There is still no total across all feats, no percentage and no rank.
- **Accounts.** The standing decision in `docs/phases/STATUS.md` says an account exists only for the online save. An account also holds the feats (section 7 of `docs/plans/achievements-and-feats.md`), and a linked Discord sign-in lets the player post to the project's server and use `/feats`. Sign-in stays on Settings, Saves.
- **Privacy.** `PRIVACY.md` says what steps 3 and 4 send and store: the feat's facts and the Discord id go to Discord on the player's tap, and the server keeps one row for each post.

## The card

Two looks, in two sizes (a post, 1080 × 1350, and a story, 1080 × 1920):

- **Light** is a museum record on parchment: the badge laid down as a find with its shadow and two measuring lines that carry no number, the tier and state, the name, the condition, then rows for the scenario, the heroes and the game, and at the foot the date and `Middle-Earth Player · ringsplayer.app`.
- **Dark** is a find on dark felt under one cool light: a very large badge, then the same text at the left, with the game on one line and the heroes on the next.

The ground of each look is one picture file, made once as `docs/handover/achievements-and-feats.md` (How to change a picture) says. The text, the badge and its shadow are drawn, never part of the ground.

One pure model turns a feat and its run into the card's fields. One layout description places them, and both the app and the bot read it (step 3), so the two drawings cannot drift apart: a test compares them on one sample card.

## 1. The feat card and Copy text

- **The player gets** a Share button on the sheet of an earned feat or a ticked achievement. It opens a preview of the card with the size and the look to choose, a switch that leaves out the game's rows, and Share picture, Copy text and Done. Share picture opens the system share sheet on a phone; the web and the desktop save or copy the picture. Copy text gives the same record as plain lines, heroes included. One haptic plays on the hand-off, with no other motion.
- **Built**: the model and the layout description with their tests, the off-screen drawing with Skia, the two grounds, the share sheet's package for the phone.
- **Docs in the same change**: `PRIVACY.md`, `docs/brief.md` (Feats), `docs/design-system-feats.md`, `docs/architecture.md` (Earned feats).
- **Exit**: an earned feat shares as a picture in both looks and both sizes with no network request, and a feat that is not earned has no Share button.

## 2. The account's copy of the feats

Section 7 of `docs/plans/achievements-and-feats.md`, as written there. Steps 3 and 4 read its `feats` table.

## 3. Post to the Discord server

- **The player gets** Post to the Discord server on the share sheet. The button says why it cannot post: not signed in, no Discord linked, or not a member of the server; the first two send the player to Settings, Saves. The first post asks the player to confirm and says where it goes, the name it shows and what it holds. The feat's sheet gets Remove post.
- **The post** is in `#feats`, by the project's bot. It names the player without a ping and shows the Dark card, drawn by the bot, with the name, the condition, the scenario, the heroes and the game as fields.
- **The path**: the app sends ids only (the feat or achievement, the scenario, the hero card codes, the difficulty, the rounds) to the account server. The server checks the session, the linked Discord id, each id against the lists the data build writes for it (every hero the catalogue holds, fan-made included), the membership and the limits, then asks the bot's Worker to draw and post. The bot token stays in the bot's Worker. No text and no picture from the player is in the path, so a changed app cannot make the bot post other content.
- **Limits**: at most 10 posts an hour for an account, and one live post for a feat: a second post of the same feat replaces the first. The server keeps one row for each post (account, feat, message) for the replace and the remove.
- **Accepted**: the server cannot prove that a feat was earned, since a feat is earned on the device. A feat gives nothing and has no rank.
- **First task**: check the Worker's size and time limits for drawing a picture, and the Discord permission the bot needs to read the server's members, against their current documentation, before any code.
- **Docs in the same change**: `PRIVACY.md`, `docs/architecture.md` (Accounts), `docs/discord-issues.md`, the standing decision in `docs/phases/STATUS.md`.
- **Exit**: a linked member's tap puts one post with the drawn card in `#feats`; a request with an unknown id, another account's session or a non-member posts nothing; the player can remove the post.

## 4. The `/feats` command

- **A member gets** a reply only they see: the latest feat, then the earned feats by family, each family with its count ("Slayer · 5 of 11"), and the date of the last upload. Its buttons are Achievements, One feat and Show in this channel; the public copy goes to `#feats` only, from any channel. A member with no linked account is told where to sign in.
- **No member reads another member's feats.** The command has no member option: the bot uses the Discord id that Discord gives it.
- **Built**: the command in `discord/commands.json`, and one request from the bot to the account server for the feats of a Discord id.
- **Docs in the same change**: `docs/discord-issues.md`, `docs/brief.md` (Feats) for the counts.
- **Exit**: the reply matches the account's copy, is private until the member taps Show in this channel, and a member with no account gets the sign-in reply.

## 5. The game card, then the family card

- **The game card** shares a full game from the Resolution, the standalone outcome and History: the result, the scenario, the score, the rounds, the heroes and the feats earned.
- **The family card** shares one family: its badges, earned and dimmed with the words Earned and Not earned, and its count with a meter.
- Both use the model, the two looks and the buttons of step 1.
- **Exit**: both cards share from their screens in both looks.

## Not in this plan

Rarity figures, ranks, a total across all feats, public profiles, share links with a preview page, a post without a tap, a reminder to share, a reward for a share, a player's own Discord webhook, and Discord status on the desktop app.

## Sketches

Two artifacts, private to the user, changed with the claude-artifacts tools:

- The design canvas, slug `2759e761-80e7-42dc-aaae-cc90e55b8a62`: the share sheet, the cards, the Discord post, the button's states, the first-post sheet and the `/feats` reply, as `project/<name>.dc.html`.
- The review page, slug `9dc249b4-7c8f-4709-9bf4-b37ed6954ae5`.

The two looks are Higgsfield jobs `0495e40a-f2c5-4489-ba6f-77a728e5acc0` (Light) and `595cc67e-619d-4c54-a770-4282a6c9e98c` (Dark). They are pictures of a direction with their text painted in: the built card draws its text.
