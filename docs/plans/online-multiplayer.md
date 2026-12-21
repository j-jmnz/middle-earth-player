# Plan: online multiplayer

Two players play one standalone scenario from two devices, each on one seat of the two-seat engine. A small server puts their intents in order; each device runs the reducer. It is built and ships as a beta: `ONLINE_PLAY_LIVE` is true, the release workflow deploys the room server and a real release fails while that deploy fails (`docs/releasing.md`, Room server). What stays open is under Open after the launch, at the end of this plan.

Sections 1 to 9 are built, except what section 9 lists as not built. The user approved every other section on 2026-12-15 (Decisions, Approved on 2026-12-15). They are built in this order: the invite links of section 9, then sections 15, 13, 10, 14, 12, 11 and 5. Each adds one thing.

## Decisions

### Product

The user agreed these on 2026-12-13.

- **Online play joins the product.** Two players first, on the engine's two seats. Standalone scenarios first (`docs/brief.md`, Standalone play).
- **A player signs in to open or join a table**, with the account the online save uses (`docs/architecture.md`, Accounts). The sign-in sheet opens where the player needs it: on the briefing's Online choice, on a table in the lobby, on an invite link. It returns the player to the same place.
- **Public and private tables.** The host opens a table as public or private. A lobby screen lists the public tables. A private table has an invite link. No automatic queue.
- **A public table can be announced on the project's Discord server**, when the host allows it.
- **A profile is permitted**, and is a separate task. This plan only prepares for it (section 6). Friends stay a non-goal.
- **The app does not go into an official store.**
- **Every platform plays from the first step**: the web app, the Android and iOS apps and the desktop app.

### Architecture

The user agreed these on 2026-12-13.

- **A relay server, with the engine on each client.** A Durable Object for each room orders the intents and stores the log. The server runs no rules and is not deployed when a rule changes.
- **Hidden cards are not protected.** Each device holds the seed and the whole state: a player's, and a spectator's too. The table hides what the rules hide; a changed client could read it. In a cooperative game that player spoils only their own table.
- **Cloudflare, in a Worker of its own** beside `accounts/`, `webapp/` and `discord/`, written in TypeScript. It imports nothing from `src/` but the protocol folder (section 7). Section 4 measures it before the choice is final.
- **No framework and no peer-to-peer.** The reducer already does what boardgame.io, Colyseus and Nakama offer. WebRTC needs a native module and a TURN server.
- **The server picks the seed.**
- **Each client sends a digest of its state after each intent**, and the server compares the two. Section 2 says which digest.

### Play

The user agreed these on 2026-12-13.

- **A player sees what the other does as it happens**: the card under the pointer or a resting finger, each pick, a drag, an armed button.
- **A player can prepare an answer** while the other decides.
- **A player comes back to the table with no dialog** after the app was in the background.
- **No move is sent while the device is disconnected.**
- **Undo is a message in the log.**
- **Open hands and Spectators are options of a table**, set when the host opens it and changeable from the table menu during the game.
- **A Discord reminder is sent only by a player**, never by a timer.
- **A player who leaves can give the seat to the other**, who goes on as a two-handed game on one device.
- **An online game is in each player's History and earns feats** as a two-handed game does.
- **Phones get engine updates over the air**, and the desktop app takes a newer version without a new installer.

### Approved on 2026-12-15

The user approved these on 2026-12-15 (user instruction, 2026-12-15). Where a line elsewhere says otherwise, this group wins.

- **Everything is built.** The invite links that open the app (the rest of section 9), then section 15 (leaving a table and giving the seat), 13 (Open hands and Spectators), 10 (public tables with Block and the Discord post), 14 (Remind on Discord), 12 (live signals with Point and the prepared answer), 11 (chat with Report and Ban) and 5 (updates for installed apps), in this order.
- **Chat is free text at the table only.** No lobby chat. The legal duties work of section 11 still comes first. Fixed phrases and a public table's Free text switch are in `docs/online-chat-duties.md`, Fixed phrases and free text at a public table.
- **Updates.** The phone half and the desktop half are both built. The phone half's check on a device is the user's.
- **Public tables, design A.** One rich row for each table: scenario, difficulty, host name, the host's heroes, options and waiting time. A state filter: Can join now, All, In play. Filters sit behind one Filters button on a phone and in a row of menus on a desktop: scenario, difficulty (multi-choice), Open hands (Any, On, Off), Fits my deck, Hide tables that need an update, and the order (Waits longest, Newest). Active filters show as removable chips with "N of M tables match". Filters are kept on the device. A table that fills stays a moment, marked "Just filled". A table whose host is away is not listed. An empty list shows Open a public table. A list the filters empty shows "No table matches your filters" with Clear all filters and Open a table like this. On a desktop a detail pane shows the selected table: host, heroes large, options, Join this table and Watch.
- **Marks.** The other player's live marks are the spirit blue token. The player's own pick stays silver.
- **Chat.** A panel at the right of the table. When it is closed, a new message shows as a one-line preview.
- **The name sheet.** Block and Report are on it. Report is also on a long press of a message. A blocked player is not told.
- **Settings.** One Online play section (display name, the Discord reminder switch, blocked players) and a separate Updates section.
- **Leaving a table.** One sheet offers Back to Scenarios, Give my seat and Stay at the table.
- **Spectators.** A player can remove a spectator. A change of the Spectators option during a game needs the other player's agreement.
- **The default display name** is the Discord name, fitted to the name rules, shown in the name step for the player to save. Built.

### For the user to decide

On these four points the user agreed another rule on 2026-12-13, and the code or the law does not allow it as agreed. The plan holds the rule below until the user decides. The chat point is settled in part by the group above.

- **Versions.** Agreed: a room pins the engine and catalog versions, and a client on another version cannot join. The engine version changes about twice a day and a room lives for weeks, so a pinned room would end at the next release. Rule: a room carries a stamp, the engine version and the game's `world` hash (`docs/brief.md`, Persistence and shipping). A game crosses an update as a local game does (section 8, Crossing an update). While one player is on an older build the table says "Waiting for <name> to update".
- **A player's own move.** Agreed: it shows at once, before the server answers. Rule: it shows at once when it shows nothing hidden. A move that draws or turns a card up (`showedHidden`, `src/rules/engine/undo.ts`) waits for the server, because a refused move cannot hide the card again. Only the seat the engine asks sends a move, so two moves never cross.
- **A difference between the two devices.** Agreed: it repairs itself. A copied state makes the log untrue: the log no longer replays to the table. Rule: each device first replays the room's log. If they still differ, the room takes one device's state as the game's new start, once in a game, and the run is marked. A second difference stops the table (section 8, Repair).
- **Text chat between strangers.** A service that lets users read each other's text has legal duties at any size (What the plan rests on). Rule: free text at the table only, no lobby chat (Approved on 2026-12-15), and section 11 does those duties before any chat ships. If the duties are more than one owner can keep, the user chooses fixed phrases.

### Recommended by the agent

Numbers and rules the agent proposed. The user agreed the 4 KB intent, the log limit, the room's lifetime and the undo rule; the others stand until the user changes them.

- **Limits of a room.** One intent 4 KB, twenty a second. One batch of automatic answers 32 KB. One deck 16 KB. One chat message 500 characters, five in ten seconds. One live signal 256 bytes, fifteen a second. One state copy 128 KB. 5,000 entries in a log (the longest golden has 1,723; "What the plan rests on"). Deletion after 30 days with no move.
- **Limits of an account.** Five open rooms, twenty opened in a day, ten wrong room codes in ten minutes; a wrong short code counts as a wrong room code (`docs/architecture.md`, Online session, The short code).
- **Undo.** A player takes back only their own last intent, only when it showed nothing hidden, and only before the other player has moved.
- **Resign.** Online, Resign needs the other player's OK. A player who wants out alone leaves (section 15).
- **A change of a table option during the game.** Either player proposes it. A change that shows more (Open hands on, Spectators on) needs the other player's OK. A change that shows less applies at once.
- **Spectators.** Eight at most. A player can remove one. The table shows a spectator the hands only while Open hands is on.
- **Reminder.** One in ten minutes for each table, and only to a player who turned on Let players remind me on Discord.
- **Chat storage.** Table chat is deleted with its room.
- **An absent player.** After seven days with no connection from a seat, the other player can take it (section 15).
- **Update host.** The project serves the phone and desktop updates from its own bucket, and signs them. Expo's service is faster to start with and is a third party in `PRIVACY.md`.
- **Block and a link.** A player who blocked someone can still follow a link to that player's table: the link is a private way in, and a block hides lists and refuses the blocked player's join (agent recommendation, no source settles it). A refused join says "This table is full", so the blocked player is not told.
- **A public table's Discord post.** A table is posted once, when it opens with Announce on. The post is edited to the table's last state (full, started, over, closed or expired) and is never deleted for a table; a table that frees a seat again is not posted again, and its post says open again (user instruction, 2026-12-16; `docs/architecture.md`, Accounts, Tables on Discord). The one delete is the account's deletion.
- **A display name.** 3 to 20 characters, unique when case and look-alike characters are folded, changed at most once in seven days.

## What the plan rests on

Measured on a development machine with a scratch script, on golden games and the `duo` and `sea-duo` fixtures:

- A golden game of 145 intents replays in about 250 ms, 1.7 ms an intent. One `reduce` call has a median of 0.4 to 5 ms and a 95th percentile of 4 to 14 ms.
- Game length, read from the golden files (no game played): 1,148 goldens; entries are intents. Median 90, 95th percentile 411, 99th 814, longest 1,723 (`the-ruins-of-belegost`, two-handed, 41,574 bytes of intents as JSON, about 24 bytes an intent). One seat: median 60, longest 698. Two seats: median 132, 95th percentile 560, longest 1,723. 5,000 entries is 2.9 times the longest golden. The seeded random games of the encounter smoke (8 scenarios, 24 games each, step bound raised) ended at 769 intents at most for two hands, and 321 for one.
- State copy and digest, measured on 38 tables (20 golden final states across scenario families and 18 mid-game and final states of seeded random two-handed games): `storedState` as JSON is 10.0 KB at least, 28.4 KB median, 36.8 KB at most; gzip 1.5, 2.6 and 3.3 KB. 128 KB holds with a margin of 3.5 times. `onlineDigest` takes a median of 0.31 ms and a 95th percentile of 0.40 ms in Node 22 on a 4-core 2.3 GHz Xeon. In Chromium 158 (V8) on the same machine it takes 0.4 ms at no throttle, 1.8 ms at 4x CPU throttle and 2.3 ms at 6x (95th percentile 3.3 and 3.7 ms). The throttle is a stand-in for a phone, not a phone, and Hermes is not measured.
- One intent is 30 to 200 bytes of JSON. A table state without its undo history is 25 to 40 KB, 2 to 3 KB compressed.

Read in the code:

- An intent names no sender (`PlayerIntent`, `src/rules/core/intents.ts`). Every intent acts as `state.activeSeat`. An action window asks one seat at a time and moves to the other after a Pass (`src/rules/windows/pass.ts`), so the engine never has two legal senders at once.
- `Resign` is legal at any moment (`src/rules/engine/legal.ts`).
- The table answers for the player: `followAnswers` (`src/play/phases/stops.ts`) sends automatic Pass and Trigger intents up to `FOLLOW_LIMIT`, for whichever seat is active. The peek (`src/play/store/peek.ts`) shows either hand, since both are one player's.
- `tableDigest` (`src/campaign/digest.ts`) is a 32-bit hash of what the table shows. It leaves out the order of a deck and a hand, the seed cursor, the modifiers and the flags. It is made to stay the same across engine versions.
- `src/rules` and `src/effects` throw in some places (the round engine's step limit is one).
- `src/rules` sorts with `localeCompare` in many places, some of them on card titles. Its result can differ between JavaScript engines.
- An Undo cuts the last intent and its check from the saved log (`dropLastIntent`, `src/campaign/replay.ts`).
- The account server reads the session token only from the `Authorization` header (`accounts/auth.ts`), which a browser cannot set on a WebSocket. Its sign-in returns to one fixed address. Deleting an account deletes its rows.
- The app registers a URL scheme and no web link (`app.json`). The repository has no tool that runs a Durable Object, and it is one package on Vitest 5; `@cloudflare/vitest-pool-workers` asks for Vitest 4; its successor `@cloudflare/vitest-plugin` 1.11.3 takes `^4.1.0 || ^5.0.0` (https://www.npmjs.com/package/@cloudflare/vitest-plugin).
- The account server calls the bot through an RPC entrypoint on a service binding (`discord/rpc.ts`), with no shared secret, and counts requests in its `rates` table (`accounts/rates.ts`). `discord/` shares one leaf folder of `src/` under a lint zone.

Tried in `wrangler dev` 4.173.1 (local workerd, no account, loopback; a local result, not a deployed one), a throwaway Worker with a SQLite Durable Object, a second Worker as an RPC entrypoint on a service binding and an Analytics Engine binding:

- The Hibernation API works: `ctx.acceptWebSocket`, `webSocketMessage`, and `serializeAttachment` with `{seat, publicId}` read back with `deserializeAttachment` after the object hibernated. The object hibernated after about 10 s idle (its in-memory field reset, the sockets stayed open). The largest attachment accepted is 16,384 bytes in all; larger throws.
- `setWebSocketAutoResponse("ping", "pong")` answered 6 of 6 pings. An object that received only pings for 21 s still hibernated, so a ping neither wakes it nor keeps it awake.
- An RPC call from the object to a `WorkerEntrypoint` of a second Worker over a service binding works. While the object awaited a 400 ms RPC call, another socket's message ran and its RPC call started and ended before the first returned: a second join is not held back by the first. The room's code must treat each message as interleaved at every `await`.
- SQLite in the object survived the hibernation and a restart of the dev process with `--persist-to`. Analytics Engine `writeDataPoint` ran without error in local dev; local dev stores no data point to read back.
- Loopback round trip, one socket to the object to a second socket, 200 bytes, 500 messages: median 0.73 ms, 95th percentile 0.99 ms. The first message after hibernation took 4.9 ms against 1.8 ms warm. These are not network measures.

Read online, 2026-12-12 and 2026-12-13:

- DragnCards holds a room's state in one server process and sends all of it to every client; it protects no hidden card and enforces no rule (https://github.com/seastan/dragncards).
- The tables that enforce rules for a competitive game (Jinteki.net, XMage, the Throneteki family) run the engine on the server and send each player a view. A cooperative game does not need that.
- A Durable Object can hibernate with its WebSockets open and costs nothing while it sleeps; an incoming message counts as a twentieth of a request (https://developers.cloudflare.com/durable-objects/platform/pricing/). For about 100 players at once the estimate is 0 to 5 dollars a month.
- A socket attachment holds at most 16,384 bytes serialized (https://developers.cloudflare.com/durable-objects/best-practices/websockets/). Workers Analytics Engine is on the Workers Free plan with 100,000 data points written and 10,000 queries a day (https://developers.cloudflare.com/analytics/analytics-engine/pricing/); a call takes up to 20 blobs, 20 doubles and one index of 96 bytes, and the blobs of a data point total at most 16 KB (https://developers.cloudflare.com/analytics/analytics-engine/limits/). Data is kept three months. A forced code update disconnects the WebSockets of an active object; those accepted with the Hibernation API stay connected after the object hibernates and adopts new code (same websockets page). The Durable Objects free plan has SQLite storage only and 100,000 requests a day (https://developers.cloudflare.com/durable-objects/platform/pricing/). The documents give no limit for the sockets of one object ("thousands of clients per instance").
- A hibernated object loses what it held in memory. An automatic answer to a ping does not wake it (https://developers.cloudflare.com/durable-objects/api/websockets). A code update resets an active object after a delay (https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/).
- A Durable Object lives in one place, and a request from far away is forwarded to it (https://developers.cloudflare.com/durable-objects/reference/data-location/).
- The UK Online Safety Act puts duties on a user-to-user service of any size, an illegal content risk assessment among them; Ofcom names "the smallest community forum" (https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/helping-small-services-navigate-the-online-safety-act).
- The EU Digital Services Act frees a micro or small provider from its platform section (Article 19) and from the yearly report. The sections before it (a contact point, terms, a way to report illegal content) name no such exception (https://eur-lex.europa.eu/eli/reg/2022/2065/oj).
- `expo-updates` downloads an update at launch and applies it at the next start; `reloadAsync` applies it at once (https://docs.expo.dev/versions/latest/sdk/updates/). It can read from a server the project hosts, and can check a signature on each update (https://docs.expo.dev/eas-update/custom-updates-server, https://docs.expo.dev/eas-update/code-signing/).
- A reconnecting socket library such as `partysocket` keeps messages while offline and sends them later, unless it is set not to (https://www.npmjs.com/package/partysocket).

## Risks the user accepted

- **Legal.** Asmodee's policy forbids online versions of its games and its content in apps (https://www.zmangames.com/ip-policy/). DragnCards and Jinteki.net stay online by tolerance; neither has permission. A hosted service is easier to see than an offline app.

## Not verified

- The time from a tap on one device to the move on the other, through a Durable Object. Section 4 measures it; only the local loopback is measured.
- The most WebSockets one Durable Object holds. It bounds the spectators.
- Whether an active object's WebSockets close when a code update resets it: the documents say they do; not tried. The clients connect again either way (section 7, Presence).
- Workers Analytics Engine on the project's own account: the documents list it on the free plan; the deployed Worker confirms it.
- How the shell's tests run in workerd through `@cloudflare/vitest-plugin`, which takes Vitest 5 (section 7, Tests). Not run.
- How CI runs Hermes outside a phone. The multi-engine digest check has no WebKit, Firefox or Hermes run and no CI job.
- The desktop smoke does not join a table, and the scripted live game ends before three rounds.
- Which duties of the two laws bind this service, read against their texts. Section 11 does it.
- Whether `expo-updates` works in the unsigned iOS build. No document or forum thread names it; section 4 checks it on a device before section 5 is built. An iOS web link that opens the app needs an entitlement a free Apple ID may not have, so section 9 plans without it.
- When Discord lets a bot send a member a direct message.
- The cost of the live signals of section 12. They keep a room awake; the estimate is 0.006 dollars for each room-hour past about 870 room-hours a month.

## 1. Product lines

Not built. The docs say what the product now is, before any code.

- `docs/brief.md`, Product: online play for two players, each on one seat; the sign-in also opens and joins a table; no store listing.
- `docs/brief.md`, Non-goals: a server orders the intents of an online game and runs no rule; a profile is no longer a non-goal; friends, Patreon, a password and an email sign-in stay.
- `docs/architecture.md`: the opening paragraph, Processes and State say where an online game's intents go and who writes its state.
- `docs/phases/STATUS.md`, Standing decisions: the decisions above that bind later work.

Exit: the docs tests pass, and no doc says the app has no server in the play loop.

## 2. The same result on every runtime

Not built. Two devices that reduce the same log must reach the same state, and must notice when they do not.

- **Sorting.** Replace each `localeCompare` in `src/rules` with a plain comparison that gives the order the goldens have today. A change that moves a golden is a rule change and follows `.claude/rules/code-standards.md` (State and caches).
- **A guard.** A lint rule or a test refuses `localeCompare`, `Intl`, `toLocaleString`, the clock and `Math.random` in `src/rules` and `src/effects`.
- **The online digest.** A hash at least 64 bits wide of the whole stored state (`storedState`, `src/rules/engine/state-version.ts`) in one fixed key order: the order of every deck and hand, the seed cursor, the modifiers and the flags are in it. `tableDigest` stays what a saved game's checks use.
- **Every engine.** A check plays seeded random games and compares the online digest after each intent on V8, JavaScriptCore, SpiderMonkey and Hermes. The three browsers of Playwright run the first three; a pinned Hermes binary runs the fourth.

Exit: every golden is unchanged, and the four engines give the same digests.

## 3. Sender rule and checked intents

Not built. The server puts a seat on each intent; each client decides whether that seat may send it.

- **One sender.** An engine function says which seat may send an intent in a given state: the seat `activeSeat` names, and no other. `reduce` takes the sender when the game is online and refuses an intent from another seat with a reason. A local game passes none and plays as today.
- **Whose window.** A second function says, for a state and a seat, whether the open window is that seat's. The table and the session read it (section 8).
- **Resign.** Online, `reduce` refuses a Resign that has no agreed proposal before it in the log (section 7, Proposals).
- **A throw.** One helper calls `reduce` and turns a throw into a refusal with the error's text. The online session calls only the helper.
- **Shape.** A Zod schema checks an intent that came over the network before `reduce` sees it.
- **Smoke.** The random-intent smoke (`pnpm test encounter`) also sends malformed intents and intents from the wrong seat; each is refused, and none throws or stalls.

Exit: the new tests pass, and every golden and fixture is unchanged.

## 4. Prototype measurements

Not built. A throwaway relay on a Durable Object and a scratch page that sends a message and shows it on a second device.

- The time from a tap on one device to the message on the other: phone to browser, both in one region, and across two regions. It is also how long a move that shows a hidden card waits. Measured only on local loopback ("What the plan rests on"); the deployed Worker gives the numbers.
- The time to wake a hibernated object. Not measured: needs a deployed Worker. Local: 4.9 ms against 1.8 ms warm.
- If two players in one region wait more than about 200 ms, the same messages through a Node WebSocket server on a small VM. Not measured: needs the deployed numbers first, then a VM.
- The cost of the online digest for each intent on a phone, and the size of a state copy. Measured in Node and in throttled Chromium, and the state copy; Hermes is not measured; the deployed app on a phone gives it.
- The length of long games: the longest golden and a long two-handed game, in log entries. The log limit is set from it. Measured; the 5,000 limit stands.
- The platform parts the room leans on, each read in the current documents and tried in the prototype: the WebSocket Hibernation API with a socket attachment, the automatic ping answer, an RPC entrypoint called from a Durable Object, and Workers Analytics Engine. All four tried in local dev and read in the documents; not tried on a deployed Worker (the free-plan Analytics Engine and an account's own settings need the account).
- Whether `expo-updates` applies an update in the unsigned iOS build that SideStore signs. If it does not, the user decides how iOS plays before section 5 is built. Not measured; an iOS build signed by SideStore gives it.

Exit: the numbers are in the commit body (`Measure:`), and the host, the digest, the limits and the iOS update are confirmed or changed here. The prototype is not committed.

## 5. Updates for the installed apps

Built. The behaviour is in `docs/architecture.md`, Updates for installed apps, and the owner's steps are in `docs/releasing.md`, Updates for installed apps, which say what is set. Open, because a cloud session cannot run it:

- **Nothing is deployed.** The Worker (`updates/`), its R2 bucket, the keys, the `UPDATES_URL` and `UPDATES_BUCKET` variables and the certificate are the owner's. Until they are set, no build takes an update in the app.
- **iOS.** Whether `expo-updates` applies an update in the unsigned build that SideStore signs is not measured (Not verified). If it does not, the user decides how iOS plays, and iOS stays on the new-install sheet.
- **Devices.** A phone of each platform takes an update and keeps its saves; the packed desktop app takes a signed update and falls back to its installer's export. `pnpm desktop smoke` checks only that the feature is off with no key.
- **An update's size** is not measured, since no update was built from a release.

## 6. Account server: name, public id and the room's routes

Built (`docs/architecture.md`, Accounts, Online tables); the release workflow deploys the account server and the room server (`docs/releasing.md`). A table needs a name for each player; a profile will need an id.

- **Display name.** The player picks it at the first online action and can change it, within the rule of Decisions. The server stores it and deletes it with the account.
- **Public player id.** A random id for each account, which is neither the account id nor the provider's id. Every message that names a player carries it with the display name.
- **Socket ticket.** A signed-in client asks for a ticket for one room: short-lived, used once. The WebSocket carries the ticket; the session token never leaves the `Authorization` header.
- **Seat check.** An RPC entrypoint the room server calls on a service binding, as the account server calls the bot's (`discord/rpc.ts`), with no second shared secret: a ticket in, the account's public id and display name out.
- **Room limits.** The ticket that opens a room is counted in the `rates` table (`accounts/rates.ts`), which holds the limits of an account.
- **Tables.** One table of rooms: for each, its seats' accounts, its state and whether it is public. The room server writes it through the entrypoint. The Scenarios tab reads the list from here, so it is the same on every device.
- **Sign-in return.** The sign-in takes a return place from a fixed list of routes, a room code among them, so an invite link survives the sign-in.

`PRIVACY.md` says what the server now stores. Exit: the account server's tests cover each route, and the test target is deployed.

## 7. Room server

Built (`docs/architecture.md`, Room server); the Node and workerd tests are green, the release workflow deploys the Worker after the account server, and the app uses it while `ONLINE_PLAY_LIVE` is true. Left: the account server's call to `RoomHost.closeAccount`, which is not made and not needed for the launch (a ban holds through the room's own check, every `CHAT_CHECK_MS` in `rooms/chat.ts`; `docs/development.md`, The room server on Cloudflare, The reverse binding). A new Worker, `rooms/`, with one Durable Object class for a room.

- **A pure room.** The room's logic is one function in the engine's style: a room state and a message in, a new room state and a list of effects out (store, send, close a socket, set the alarm, ask the account server). The Durable Object class is a shell that applies the effects, and stores before it sends. An answer from the account server comes back as a message.
- **Protocol folder.** One leaf folder holds the Zod schema of every message and the protocol version. The app and the Worker both import it, under a lint zone as `discord/` has. It holds no engine code, and an intent is opaque JSON to it. The wire format is JSON.
- **Sockets.** The WebSocket Hibernation API. A socket's attachment holds its seat and public id; the seat list in storage is the truth.
- **Tests.** The function's tests run in Node, with no Cloudflare runtime. The shell's tests run in workerd, for sleep, a reset, the alarm and two joins at once: a package of their own with the Vitest the pool takes, until the pool takes the repository's. `wrangler` is a pinned dev dependency.
- **Counts.** The Worker counts rooms opened, differences, void numbers, refused intents and repairs in Workers Analytics Engine: numbers, and no id. `PRIVACY.md` says so.

- **Protocol version.** A client's first message names the protocol version. The object refuses one it does not know and says which side must update.
- **Open.** A signed-in player opens a room with the scenario, the difficulty (and, for a house rule table, the number of starting resources each hero starts with: `docs/architecture.md`, Room server, House rule number), the engine version, public or private, and the table options. The object picks the seed and a room code of 128 random bits. The account server gives the open room a second, short code of six characters that a player can say and type; the long code stays the room's identity.
- **Join.** The upgrade request carries a ticket and, from a browser, an `Origin` the object checks against the app's origins. The object asks the account server about the ticket. The answer is a message of its own, so the room gives the seat on the seat list as it then is, whatever ran in the wait. A second connection of one account takes over the first, which is closed with the reason. A third player is a spectator when the option allows it, and is refused otherwise.
- **Storage.** Everything the room must not lose is in the object's SQLite storage, never only in memory: the log, the seat list, each Ready, the decks, the options, an open proposal, the chat, the stamp and a repair's state.
- **Deal.** Each seat sends its deck. When both are ready the object counts three seconds and deals (`docs/architecture.md`, Room server), and sends both decks and the seed to every connection. Each client sends the game's `world` hash with its first digest. The two must agree, and the stamp is then whole.
- **Intents.** A client sends an intent with the sequence number it was made on and an id of its own. The object accepts it only on the current number, stamps it with the sender's seat and the next number, stores it and sends it to everyone. An intent on another number is refused and dropped; the client never sends it again. An id the log already holds is answered and not stored twice. A spectator's intent is refused. The object never reads an intent.
- **Automatic answers.** One message holds a run of a seat's automatic answers; each takes the next number.
- **Digests.** For each number, each seat sends the online digest and the `tableDigest`, or says that its engine refused the intent. Two equal digests: the object stores the `tableDigest` as the entry's check. Two refusals: the object marks the number void. Anything else is a difference, and the object accepts no intent until the repair ends (section 8).
- **Undo.** An entry that names the number it takes back. The log only grows; a replay leaves out an entry an Undo names.
- **Proposals.** An option change and a Resign each need the other player's OK. The proposal and the OK are entries in the log, so each client checks them the same way.
- **Signals.** Messages that are not stored and not ordered: the live signals. Each carries the sequence number it was made on.
- **Resume.** A client names the last number it has and its digest there. The object sends the rest in pages of 500 entries, or the number to go back to when the client holds what the room does not.
- **Presence.** A client sends a ping every 25 seconds and the object answers without waking. A closed socket shows the seat as away. A client that lost its socket connects again after a random wait of 1 to 5 seconds, then longer.
- **Sign-out and ban.** The account server tells the room server, which closes that account's sockets.
- **Limits and lifetime.** The limits of Decisions, each by message kind; an alarm deletes the room after 30 days with no move and removes its row from the account server's table.
- **Stamp.** The room keeps its stamp and raises it only as section 8 (Crossing an update) says.

The web app's `connect-src` gains the room server (`scripts/webapp/site.ts`). Exit: the tests play a scripted two-client game through the object, with a drop and a resume in pages, a hibernation between two intents, a wrong protocol version, a third connection, a void number, a difference and each limit.

## 8. Online session in the app

Built: the module, its room double and the ordering-fault shards (`docs/architecture.md`, Online session). Section 9's plumbing took the rest: the fault report route, the stored copy in `user.db` and the ticket request. A session module beside `src/campaign/session.ts` that plays one game against a room.

- **The room's log is the truth.** The device keeps a copy to open the table fast. An intent is written to the copy when the room has accepted it, never before. On resume the session drops what the room does not hold.
- **My seat.** The session knows which seat is the player's. The table offers intents only in that seat's windows. The peek shows only that seat's hand (section 9, Table).
- **Automatic answers.** `followAnswers` answers only for the player's seat and only on a state the room confirmed. Each player's own stops and free Responses settings decide them.
- **Own move.** The session reduces the player's intent. It shows the result at once when the move showed nothing hidden, and at the room's answer when it did. A refused move goes back to the confirmed state, kept by reference, and is not sent again.
- **The other player's move.** Checked by the schema and the sender rule, reduced through the helper of section 3, and shown with its steps as the table shows any intent.
- **Repair.** On a difference each client replays the room's log from the deal and sends its digest again. If the two now agree the game goes on. If not, the host's client sends its stored state; the room keeps it with its number as the game's new start; the guest checks it (`checkState`) and takes it. Both then replay from it as a rebased game does (`ActiveScenario.from`, `src/campaign/replay.ts`): Undo stops there, and the run is marked as a continued game's is. The table says which device it was set from. A second difference in one game, or a state that fails the check, stops the table for both.
- **Fault report.** A difference, a void number and a stopped table each offer Send a fault report: the scenario, both decks, the seed, the log, the two digests and the stamp, with no name, no account and no chat. The room server posts it to a channel of the project's Discord server, where a maintainer makes the issue (`docs/discord-issues.md`, What it does). `PRIVACY.md` gains it.
- **Resume.** On return from the background the session connects again, takes the missing entries in frame slices (`.claude/rules/code-standards.md`, Rendering the table and screens) and shows the table, with no dialog. While it is disconnected it sends nothing and the dock says so. The reconnect is the session's own code: no library that keeps a message to send it later.
- **Undo.** The undo rule of Decisions, sent as an entry the room orders.
- **Crossing an update.** A client on a newer stamp than the room's replays the log and compares each entry's check, as an open local game does (`docs/brief.md`, Persistence and shipping). When the replay matches it says so, and waits: "Waiting for <name> to update". When both seats match on one stamp the room raises its stamp. A client on an older stamp is told to update and sends nothing. When a replay does not match, the table offers both players Continue, which rebases the game on the last state both agreed as Repair does, or Close table.

Exit: a test plays two sessions against a room double through a refused move, a move that shows a hidden card, a drop, an undo, a void number, a forced difference of each kind and an update. An ordering-fault test, a shard beside the encounter smoke and in `slowFiles`, plays seeded random two-session games against a double that drops, repeats and delays messages and cuts connections: both sessions end on one digest or stop. The compiler test stays at zero bailouts.

## 9. A private table, from briefing to result

The first step two people can play, on every platform. The plumbing is built and on (the store, the socket opener, the table's copy in `user.db`, the account client's calls, the sign-in's return place, the desktop policy and the fault report route); the briefing's Online choice, the sign-in and display-name sheets, the waiting room (private tables only), Join with a link, the table screen, the Online tables list, the result and the invite links (the Android app link, the invite page of a phone's browser with Open in the app by the scheme) are built; public tables are not. The invite page shows only what the link holds, since the room server gives nothing without a ticket; the app link is verified once the release fingerprint is set as `ANDROID_CERT_SHA256` (`docs/releasing.md`, Web app).

- **Briefing.** The standalone briefing's seat choice gains Online beside True solo and Two-handed (`docs/brief.md`, Screens). With Online the host picks the difficulty (with the Starting resources choice while that setting is on), one deck, public or private and the table options, then Open table.
- **Sign-in sheet.** A signed-out player gets it here, then returns to the briefing with every choice kept. The first time, the display name.
- **Waiting room.** Each seat with its name, heroes, starting threat and Ready. The guest picks a deck there; a changed deck clears both Ready marks. The loadout check runs on both decks together and names the card. The invite link, with Copy and Share. The host can remove the guest and Close table. A guest who leaves frees the seat. A waiting room closes 30 minutes after its host disconnects. The room deals three seconds after both are ready.
- **Invite link.** An address of the web app, `/online/<code>`, that holds the room code. On Android it opens the app (an app link the release key verifies). In a phone's browser (a touch device at compact width, no app) the page first shows the invite page: the scenario, "<host> invites you to this table.", the host row when the room can give it, Open in the app (the app's scheme, which is how iOS opens the app) and Play in the browser (the waiting room). A desktop browser skips the invite page. The choice is not remembered. A guest with no app plays in the browser.
- **Join with a code.** The Online tables section takes a pasted invite link, the long code or a short code, for an app a link cannot open: the desktop app, and iOS when the button is not used.
- **Update.** When a table needs a newer stamp, an installed app offers Update: it takes the update of section 5, keeps the room code and reloads into the table.
- **Desktop.** The shell's policy and its `connect-src` allow the room server and the ticket route (`desktop/policy.ts`, `desktop/serve.ts`).
- **Table.** The player's own seat and hand. The other seat's dial opens that play area, as the peek does in two-handed play, and never the hand. For each window kind the dock has a line for the other player's decision, with the name ("Waiting for <name> to choose a defender"). The dials read "You" and the other player's name. Resign is a request in the dock: the other player keeps playing or agrees, and the asker can withdraw.
- **Scenarios tab.** An Online tables section at the head, read from the account server's table of rooms: the games in progress, each with its state and the other player's name, and an accent mark when it is the player's turn.
- **Result.** The outcome screen for both. Play again opens a new waiting room for the same players (with choices of scenario, difficulty and decks: `docs/architecture.md`, After the game). Each player's device writes a run with the seat that was theirs, judged for feats as a two-handed run. A feat check that reads what a player chose reads the seat that was theirs (`RunSetup.own`): `notPrebuilt` (the seat's deck), `heroesOnlySphere`, `oneSphere`, `heroesOnlyTrait`, `heroesNamed` and `sharedTrait` (the seat's heroes), the counts of decks and heroes, the earlier relations `otherHeroes` and `sameHeroesNormalAndNightmare`, and the profile's hero, sphere, pair and deck figures. A check that reads how the game went reads the game: finished, won, difficulty, firstOfCampaign, rounds, `threatEach`, `threatAny`, `noCharacterLost`, `noHeroLost`, `heroesLeft`, `committed`, `fact`, `coveredEveryPlayer`, `endTrait` and the destroy counts (`docs/architecture.md`, Run facts). An online run keeps no deck id, so a feat that counts saved decks counts none from it. A repaired game has no play facts, as a rebased game has none (`docs/architecture.md`, Run facts).
- **Not built in this section.** Public tables (section 10), the Open hands and Spectators options, Block and chat, and a `pnpm desktop smoke` check that joins a table (the check needs the dev override and a policy allowance for the local servers).
- **A name is one control.** Wherever another player's name shows, a tap opens a sheet. Sections 10 and 11 put Block and Report on it. The profile task replaces it.

`docs/brief.md` (Screens), `docs/architecture.md` and `docs/design-system.md` describe the new screens. Exit: two browsers play a scenario to its result through `pnpm browser run scripts/browser/online-table.ts` (`docs/development.md`, Playing a table live), and `ux` has reviewed the screens. `pnpm desktop smoke` does not join a table yet.

## 10. Lobby and public tables

Built (design A of Approved on 2026-12-15): `docs/architecture.md`, Accounts, Public tables, says how. Open: a deployed run (the owner's Cloudflare and Discord credentials; `TABLES_CHANNEL_ID` in `docs/discord-issues.md`; the post of a game to watch in `SPECTATE_CHANNEL_ID`, below), and the later features that share the screens: Watch for a table in play needs section 13's spectator seat, the Discord reminder switch in Settings needs section 14, and the chat and Report on the name sheet need section 11.

## 11. Chat and moderation

Built (`docs/architecture.md`, Chat relay, Chat reports and bans, Chat in the app; `docs/online-chat-duties.md` holds the duties and what the owner does; `docs/discord-issues.md`, Chat reports and bans). The chat is at the table and in the waiting room. A spectator neither reads nor writes it (the picture's default was read-only; the duties doc says why). Nobody is told of a block, a mute or a report.

Open:
- **The owner's tasks** (`docs/online-chat-duties.md`, What the owner must do): the contact address (`src/screens/account/contact.ts` holds a placeholder), whether a legal representative is needed in the EU and the UK (depends on where the owner lives), the Ofcom risk assessment and children's access assessment, `MODERATION_KEY`, `BAN_KEY`, `MODERATION_CHANNEL_ID` and the bot's new commands. The chat is on with online play (`ONLINE_PLAY_LIVE`); a real release stops while the contact address is the placeholder (`scripts/release/contact.ts`), and `docs/releasing.md`, Room server, lists the owner's steps in order.
- **A ban during a game** holds within `CHAT_CHECK_MS` (`rooms/chat.ts`): the room asks the account server. A push needs the account server to bind the room server, which two Workers that each need the other deployed first forbid on a new account; the pull check is the design.
- **The report's note** is in the protocol (200 characters) and the Discord post, and the app has no field for it.
- **Reports are read by one person**: a report waits for the owner. A second moderator means a role on `/ban` (`docs/discord-issues.md`, Choose who can use it).

## 12. Live signals and Point

Built (`docs/architecture.md`, Room server, Online session; `docs/design-system-table.md`, Live signals): the marks, Point at a card and at a place (a seat's threat dial included), the armed button, the prepared answer (kept through an app restart) and the screen reader's actions on a card. Still open:

- The prepared answer's note in the dock is cut to the dock's line count (the full text is under the dock's More button).

## 13. Table options: Open hands and Spectators

Open hands and Spectators are built (`docs/architecture.md`, Room server, Seats; Online session, The table and the result): both are options the host sets when the table opens, and a change in play needs the other player's OK in both directions (Open hands turned off applies at once). A spectator joins with a `watch` ticket (Watch on the public list) or the table's link when both seats are held, replays the log, sees a hand only while Open hands is on, and acts on nothing; a player removes a spectator, who cannot return, and turning Spectators off removes all. When the game of a public table with Spectators and Announce on starts, the bot posts it in the spectate channel (`SPECTATE_CHANNEL_ID`; `SPECTATE_ROLE_ID` adds a role mention) with the scenario, difficulty, both display names and a Watch button, and edits the post to its end when watching ends (the game ends, the table closes or Spectators or Announce goes off), without deleting it (user instruction, 2026-12-16) (`docs/architecture.md`, Accounts, Public tables). Still open:

- **The lobby row** does not show the two options as a row; the waiting room says only that Open hands is on.
- A spectator sees no table chat until section 11 is built; the room refuses a spectator's signal as it does the other acting messages.
- The list of spectators has no "Since round N" line: the room keeps no round for a spectator.
- The spectators' count chip and the dock's line of a spectator use the same words as a player's (`otherLine`); the design's WATCHING overline in the dock is not drawn.

Exit: tests cover Spectators at opening and a proposed change of it both ways, a spectator's intent and every other acting message refused by the server, the audience scrub, removal and the cap on removed ids, and a spectator's session replaying and following the log (`rooms/spectators.test.ts`, `src/campaign/online/session/spectator.test.ts`); `scripts/browser/online-spectators.ts` plays the flow in three browsers.

## 14. Remind on Discord

Built (`docs/architecture.md`, Accounts, Reminders; `docs/design-system.md`, Online play; `PRIVACY.md`, A reminder on Discord). A tap on Remind on Discord has the bot send the other seat one direct message: the scenario, the sender's name and the table's link. Nothing else sends one. The button is on the table's dock where the player waits for the other, on the take-seat panel and on the row of the Online tables list. The limit is the Decisions': one reminder in ten minutes from a player at a table, and in addition ten taps an hour for an account, refused ones included. The switch Let players remind me on Discord is kept on the account server, off until the player turns it on (the Decisions: a reminder goes "only to a player who turned on" the switch), and deleted with the account. A failed send does not use the limit. The design's note "You can send the next one tomorrow" gave way to the Decisions: the notes read the real time of the next one.

Still open:

- The server cannot check that it is the other player's decision or that the other player is away: it runs no rule and the room row holds no turn. The app shows the button only while the other player decides; a changed app can tap it at any time at a table with both seats held, and the limit bounds that.
- The message does not name the round ("It is your decision in A Shadow of the Past, round 4."): the server holds no round.
- The button does not show before a tap which of "Cannot get reminders" and "No Discord sign-in" will answer: the account server tells only on a tap, so a block and a switched-off switch stay unknown.

## 15. Leaving a table and giving the seat

Built (`docs/architecture.md`, Room server, Seats in play; Online session, Seats in play). Still open:

- The offer to take a seat after the absence is shown on the table's dock, not on the invite link's page: a player who comes by the link finds the seat taken or the table full.
- A third account never takes a seat: the other player takes it (Decisions: the player who leaves gives the seat to the other, who goes on two-handed on one device).
- A device writes the standalone game before it asks for the seat and deletes it when the room refuses, so only a power loss between that write and the tap leaves a game the room still holds (a second copy that the player may delete).
- Exit: the room and the session test a given, a taken and an alone seat. The run of a handed-over game is read with no `own` seat, as a local two-handed game's is. No test plays one on to its result on one device.

## Open after the launch

Online play is on as a beta (user instruction, 2026-12-16). What stays open:

- **The legal question.** Whether the owner must name a legal representative in the EU and the UK, and the Ofcom assessments (`docs/online-chat-duties.md`, What the owner must do).
- **The contact address.** `CONTACT_ADDRESS` holds a placeholder; a release warns about it and goes on.
- **The update keys.** Updates for installed apps stay off until the owner sets the keys (`docs/releasing.md`, Updates for installed apps); a table that needs a newer version shows the new-install sheet meanwhile.
- **The owner's setup before the first release with online play**, in order, are in `docs/releasing.md` (Room server).

## Not in this plan

- Three and four players. `seatCount` is 1 or 2 and `seats` is a pair; more seats is an engine task of its own.
- An action window either seat acts in without a Pass first. The engine asks one seat at a time; a change is an engine task with its own goldens, and it brings back two moves that cross.
- Campaign play online. A campaign save lives on one device and needs an owner rule first.
- The profile screen and what it shows; friends.
- An automatic queue.
- Push notifications.
- An engine on the server, and with it protected hidden cards.
