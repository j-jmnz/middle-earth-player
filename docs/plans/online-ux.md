# Plan: online play, the player's experience

Online play is built and ships as a beta (`docs/plans/online-multiplayer.md`). This plan holds nine changes to what the player sees and does. No rule of play changes. The user chose the design of each change from three proposals (user instruction, 2026-12-16). The mock-ups are on one canvas, named by the codes below (4B, 7A): https://claude.ai/artifact/AGEv28LLM4K5jGkLmZ9mo7. A mock-up shows the parts and their order; the design system decides every colour, size and component (`docs/design-system.md`, Online play).

## What the plan rests on

Read in the code:

- Online play has no screen of its own. The Online tables list is a fold of the Scenarios tab (`src/screens/online/online-tables.tsx`), Public tables is a row in that fold, and a table opens only from a scenario's briefing.
- A room's code is 22 characters (`accounts/room-code.ts`). The invite is the link with Copy and Share (`src/screens/online/invite-panel.tsx`). No player can say or type the code.
- The waiting room is one page: seats, lines, the invite, the deck picker and the controls (`src/screens/online/lobby-view.tsx`). The host taps Deal after both players are ready. The decks are compared only for a card they cannot share.
- No file under `src/screens/online` or `src/campaign/online` starts a sound or a haptic, sets the browser tab's title or asks for a notification. The dock's line is the only sign that the decision came to the player.
- One quiet line under the top bar says every state of the connection (`statusLine`, `src/screens/online/words.ts`). It does not say what the player can still do.
- A table opens at its newest state. Nothing says what the other player did while the player was away.
- The result offers Done and Play again, which opens the same scenario.

Read online, 2026-12-16:

- Board Game Arena measured that about 40% of its tables do not start, so a list with no table is the usual state (https://en.boardgamearena.com/news?id=420). Its players ask for a recap of the moves since their last one (https://da.boardgamearena.com/bug?id=1425).
- hanab.live, a cooperative card table with a small community, lights the active player's name, plays a sound and a desktop notification on the player's turn, has no timer unless the table sets one, and copies its lobby to Discord (https://github.com/Hanabi-Live/hanabi-live/blob/main/docs/features.md).
- Jackbox joins by a 4-letter code and added a QR code that opens the page with the code filled in (https://www.jackboxgames.com/how-to-play-party-pack-nine-remotely/).
- A person's attention leaves after 10 seconds of waiting, so a longer wait must let them do other work (https://www.nngroup.com/articles/response-times-3-important-limits/).
- A notice about a lost connection must say at once what still works, and must not rest on colour or on the word "offline" alone (https://web.dev/articles/offline-ux-design-guidelines).
- Apex Legends was tuned with microphones off, so pings on things replace speech (https://gamedeveloper.com/design/respawn-played-with-muted-mics-to-get-i-apex-legends-i-smart-comms-system-just-right). The official digital game of this card game has emotes and a ping in co-op, and no free text (https://steamcommunity.com/app/509580/discussions/0/1738883070319834984). Among Us gives fixed phrases by default and free text only to an account that asks (https://www.innersloth.com/info-on-accounts).
- Overwatch's thanks between players cut matches with abusive chat by 16 to 26% (https://gamedeveloper.com/design/social-features-have-cut-down-on-toxic-behavior-in-i-overwatch-i-). Board Game Arena says most bad marks are given for a personal reason, so a bad mark is not shown (https://en.doc.boardgamearena.com/Reputation).

Not verified: no source was found for a ready check, for a rematch flow or for planned tables in a small game. Those proposals are the agent's own.

## The order

The changes are built in this order: 4, 7, 2, 3, 6, 1, 8, 5, 9, on one branch that lands as one pull request. Each change is one task: its code, its tests, its words in the feature's `words.ts`, its part of `docs/design-system.md` (Online play) and `docs/architecture.md` (Online session), and screenshots from the live scripts (`docs/development.md`, Playing a table live). A change that sends or stores something new updates `PRIVACY.md`. No rule of play, golden or `data/` file changes, and the local table is not changed.

Kept exactly in every change: a player's move is never sent while the device is disconnected, no turn timer exists, a reminder is sent only by a player, and a blocked player is not told (`docs/plans/online-multiplayer.md`, Decisions).

## 4. Whose decision it is

Built: the turn mark in the top bar, the decision cue (`session/cue.ts`, the store's `cues`) with its sound, haptic tick, line, tab title and web notification, and the three switches of Settings, Online play. The line that says what the other player decides stands under the bar, not beside the mark. Mock-ups 4B and 4A.

- **A turn mark in the top bar.** Both players' names in one capsule; the name of the seat the engine asks is lit, the player's own in the accent and the other player's in the spirit blue. Beside it, while the other player decides, one line says what that player decides (the dock's title for that window). The mark is a name sheet control for the other player's name.
- **A cue when the decision comes to the player.** It fires once when the seat the engine asks changes to the player's seat after the other player's move, never for an automatic answer and never while the table catches up. It is: one sound, one haptic tick, a line at the top of the play area for a few seconds ("Your decision", then the other player's last move in words), and on the web the tab's title ("Your decision · <scenario>") until the player acts or the tab is in front. On the web and the desktop a system notification is shown only while the window is hidden and only after the player turned it on.
- **Settings, Online play.** Three switches: Sound for my decision, Haptic for my decision, Notify me when the window is hidden (web and desktop only; turning it on asks the browser's permission).

## 7. Connection and presence

Built: the banner above the top bar with Try now and the countdown, the dimmed dock, the line when the connection is back, the browser's offline event that makes the banner prompt, and the presence dot, the quiet line and the dock note. The words of an away player stand in the quiet line, not in the turn mark. Mock-ups 7B and 7A.

- **The player's own connection.** While the socket is down, a banner above the top bar says: no connection to the table, the game is saved, and that the app tries again, with Try now. It replaces the quiet line for the `connecting` after a drop and `disconnected` states only. The dock's sending buttons are dimmed with the line "Not sent while there is no connection." The player can still read cards and look at the table. When the connection is back, one line says so for a few seconds.
- **The other player's presence.** The other player's name in the turn mark carries a state: here (no words), "away N min" after the seat's socket closed, and "away since <day>" past a day. While the player waits for an away player, the dock's note says that the seat is kept and the game goes on when they come back; Remind on Discord stays as it is.
- The states `syncing`, `repairing`, `waiting`, `update`, `mismatch` and `stopped` keep their line and their controls.

## 2. The invite

Built, with one deviation: the invite page's card is the same for every room ("You are invited to a table"), for the export is static and a per-room card needs a call from the web app's Worker on every page load (`docs/architecture.md`, Online session, The invite). The short code is made by the account server with the open room's row, not by the room server. Mock-ups 2C and 2A.

- **A message ready to send.** The waiting room's invite section has Share the invite (the screen's one primary, or a secondary while the bar's I'm ready is the primary), then Copy link and Show code; once the second seat is held it is Link and code with those two only. The shared text is one sentence with the host's name, the scenario and the difficulty, then the link. The invite page's HTML carries Open Graph tags (title, description) so the link shows a card where it is pasted; the tags are read from the room's public facts, the same that the invite page shows.
- **A switch, "Tell me when a player sits down."** While it is on and the host is on another screen of the app, a notice in the app says that a player sat down, with Go to the waiting room. It uses the system notification of change 4 when the window is hidden and the player allowed it.
- **A short code.** A room has a second code of six characters from an alphabet with no look-alike characters, shown as two groups of three. Join with a code takes it. The account server makes it with the open room's row, keeps it unique among open rooms and frees it when the seat is taken or the room closes; its wrong-code limit covers it. The long code stays the link's code.

## 3. The waiting room

Built: the seat tiles, the room's count to the deal (`RoomView.dealAt`, `rooms/count.ts`), Your fellowship (`fellowshipOf`) and the deck row. Mock-ups 3A and 3C.

- **Two seats side by side**, each a tile: the hero trio, the name with its marks, the starting threat and the seat's state.
- **No Deal button.** When both players are ready the room counts down three seconds and deals. Either player stops it with "Wait, not ready", which clears that player's Ready mark. The count is the room server's, so both devices show the same one.
- **Your fellowship**, a panel under the seats once both seats hold a deck: the count of heroes of each sphere, the two starting threats, the heroes both decks hold (the danger line that exists) and the unique cards both decks hold, by name, with "Only one copy of each can be in play." The unique cards are read from the faces only while Open hands is on; without it the panel shows the heroes' facts alone.
- The player's deck is one row with Change, which opens the picker; the invite section follows the seats while the second seat is free.

## 6. Coming back to a game

Built, with two deviations: the sheet lists the other player's moves only (no "Table" lines of the table's own events) and has no "Play the moves again". The sheet (`online/since/`), the list's recap (`online/recap.ts`) and the Discord reminder's round and phase (`at`, passed by the sender's app, since the servers run no rules) are built. Mock-ups 6A and 6C.

- **Since your last move.** When a table opens and the room's log holds entries after the last one this device showed, a sheet over the table lists them in words (at most eight lines; older ones fold into "and N earlier moves"), then what the table asks of the player now. Show the table closes it. The lines are the table's own words for a move (the last move's line), so no new wording of a card exists. The sheet does not show for moves the player watched live.
- **The recap in the list.** A row of the Online tables list adds one line: the other player's last move and what is asked, from the stored copy of the game, with no replay on the list screen. The Discord reminder's body adds what the table asks of the player, when the room knows it without the rules: the round and the phase.

## 1. A front door

Built, with two choices: Go to the table opens the table that has waited longest, and the tab's count reads the device's stored rows (no request), so it changes when a table's session writes a turn (`docs/design-system.md`, Online play, The front door; `docs/architecture.md`, Online session, The screens). All tables is a pushed screen, `online/tables`, as Public tables is. Mock-up 1B.

- **A Play online card** at the top of the Scenarios tab replaces the Online tables fold. It holds: the table that waits for the player, with Go to the table; All tables with the count, which opens the list (the rows the fold has, with their recap and Remind); and Open a table, Join with a code and Public tables.
- **Open a table** from the card opens a sheet to pick the scenario, then that scenario's briefing with Online chosen.
- **The Scenarios tab carries a count** of the tables that wait for the player's decision.

## 8. When no table waits

Built, except the phrase "One minute". Mock-ups 8B and 8A. `docs/design-system.md`, Online play (The sat-down notice, Tell me on Discord), and `docs/architecture.md` (Online session, The sat-down notice; Accounts, Tell me on Discord) say how.

- **Open a table and play meanwhile.** The waiting room's Back leaves the table open, as it does today; one muted line under the switch says so and says whether the app tells the host. While a table of the player's waits with a free seat, any screen of the app shows a notice when a player sits down: the name, the scenario, Go to the waiting room and Not now. It is the notice of change 2. The switch is on for a public table and off for a private one until the player chooses, and a choice holds for both (`satNoticeOn`). On every screen but a table the notice is a band above the stack that pushes the screen down; on the local, standalone and online table it is a band under the connection banner for which the table keeps room, so no control is covered.
- **Not built: "One minute".** The fixed phrase the guest reads in the waiting room has no small path. The host is not connected to the room while away. A brief host socket for the phrase would flip `host_connected` on the row (the public list's "host away" rule and the Discord post's rows) and the guest's host-away line, and needs a stored deck and a ticket. A relay through the account server needs an account-to-room call, a room field, a capability word for a v1.20.2 client and a read in the guest's waiting room. It stays open.
- **Tell me on Discord**, a switch on the empty state of Public tables and in Settings, Online play: the bot sends the player one message when a public table opens, at most three a day, never for a table of a player they blocked or who blocked them, never to the host, only to an account signed in with Discord, only for a table the host announced on Discord, one for a table, and at most 25 players for one opening (the player told least recently first, then the one who turned the switch on first). The message has the scenario, the difficulty, the host's name and a link button. `PRIVACY.md`, `docs/online-chat-duties.md` and `docs/discord-issues.md` say where they speak of the bot's messages.

## 5. Talk without typing

Built. Mock-ups 5A and 5B. `docs/architecture.md` (Room server, Phrases), `docs/design-system.md` (Online play, Fixed phrases and free text) and `docs/online-chat-duties.md` (Fixed phrases and free text at a public table) say how.

- **Phrases on a card.** The card menu that holds Point adds four fixed phrases: "I take this enemy" and "I can defend this" on an enemy, "I need help here" and "Leave this one" on a location or a treachery in play as well (not on the quest card, a hero or an ally). A phrase is a live signal with the phrase's id, never text: the other player reads it on the card as a chip in the mark colour (spirit blue unless Settings changes it) with the sender's name for as long as a Point shows, and the sender sees their own for a moment. The limits of a live signal hold, on the Point rate.
- **Phrases first in chat.** The chat panel shows a row of fixed phrases above the field ("Good plan", "Wait", "I keep one to defend", "Your call", "Well played", "Thanks"). A phrase is sent as its id and is not a message that can be reported. At a public table the field is off until both players turn free text on from the panel; at a private table it is as it is today. A phrase needs no acceptance of the chat rules and a chat ban does not stop it. A client of v1.20.2 reads none of it (its schema is strict), so the room sends phrases, the new signal and `RoomView.talk` only to a client that asked with `phrases=1`; a seat of an older app counts as on for free text, since it cannot turn the switch on.

## 9. After the game

Built (`docs/architecture.md`, After the game). Mock-ups 9A and 9B.

- **Play again with choices.** The result's Play again opens a sheet: the next scenario of the box (when the app can play it), the same scenario, and the same scenario on the next harder difficulty; and a switch Keep the same decks, which seats both players with their decks so the waiting room needs only Ready. The other player's result says which was chosen on Join the new table.
- **Thanks.** The result has "Thank <name>" with three one-tap choices (Good partner, Good plans, Patient teacher). The other player reads it on their result or, later, as a line on the row of that finished table. Nothing is counted, shown to a third player or kept after the room is deleted, and no bad mark exists.

## 10. The Discord post of a table

Built (user instruction, 2026-12-16: "When a table is no longer available, don't delete the discord message, only update it"). `docs/architecture.md`, Accounts, Public tables, says how.

- **Edited, never deleted.** The bot edits the post of a public table to the table's last state when it fills, starts, ends, closes, is closed by its host, turns private or expires: "This table is full.", "The game started.", "The game is over.", "This table is closed.". The post keeps the scenario, the difficulty and the host's display name. A table that frees its seat is edited back to open. The Join button is on only while the seat can be taken.
- **The post for watchers** (Spectators on) is its own message in the spectate channel. It keeps its Watch button only while the game is in play, then says "The game is over." or "This table is closed.".
- **The one delete** is the account's: when a player deletes the account, or a moderator resets a display name, the server deletes the posts that carry that name, as `PRIVACY.md` says. A post's ids stay in the table's row after its last edit, so this delete can find it; the row's deletion drops them, and a finished post of a table whose row is gone stays until a moderator of the server deletes it.
- **A post that Discord no longer has** is logged and left. The bot does nothing more for it.

## Not in this plan

- Planned tables with a start time (mock-up 8C) and a list of players from the last tables (9C).
- An Online tab, a QR code, the three-step waiting room, the moves list in the dock, a shared quest plan, the fast replay and a per-player table of what each did (1A, 1C, 2B, 3B, 4C, 5C, 6B, 7C and the table of 9B).
- Push notifications on a phone.
