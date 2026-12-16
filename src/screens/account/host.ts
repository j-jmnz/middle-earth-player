// The account server's origin (docs/architecture.md, Accounts): the one place in src/ that names it. scripts/checks/account-contained.test.ts holds that.
export const ACCOUNT_HOST = "https://account.ringsplayer.app";

/**
 * Whether the account server exists. While it is false the app shows no trace of accounts: no Online save group on the Saves pages, no automatic upload, no Settings search word, no request.
 * The change that fills `accounts/wrangler.toml` with the real ids sets it to true, and scripts/checks/account-live.test.ts fails while it is true and the file still holds a placeholder.
 */
export const ACCOUNT_SERVER_LIVE = true;

/** Whether the account server counts as live: `seam` (a test's) when given, the constant otherwise. The one gate the group, the automatic upload and the Settings search read. */
export const accountLive = (seam?: boolean): boolean => seam ?? ACCOUNT_SERVER_LIVE;

/**
 * The room server's WebSocket origin (docs/architecture.md, Online session, The live switch; `rooms/wrangler.toml` names the Worker). A socket opens on `${ROOM_HOST}/open` or `${ROOM_HOST}/room/<code>` with a ticket in the query.
 * A local run names its servers through `roomOrigin` and `accountOrigin` below.
 */
export const ROOM_HOST = "wss://rooms.ringsplayer.app";

/**
 * Whether the room server exists. While it is false nothing of online play shows or runs: no Online choice, no waiting room, no Online tables section, no socket, no ticket request and no write of a stored copy.
 * It is true now: the release workflow deploys the room server (docs/releasing.md, Room server), and a release fails while it is true and that deploy fails: neither the web app's deploy nor the release runs then (`webapp-deploy` and `publish` wait for `accounts`).
 */
export const ONLINE_PLAY_LIVE = true;

/** Whether online play counts as live: `seam` (a test's) when given, else the constant while accounts are live too. The one gate every online entry point reads. */
export const onlinePlayLive = (seam?: boolean): boolean => seam ?? (devOnline() || (ONLINE_PLAY_LIVE && ACCOUNT_SERVER_LIVE));

/**
 * The local run (docs/development.md, The room server on Cloudflare): a build made with EXPO_PUBLIC_ONLINE_DEV=1 turns online play on and, with EXPO_PUBLIC_ONLINE_DEV_ACCOUNT and EXPO_PUBLIC_ONLINE_DEV_ROOMS
 * (`http://localhost:<port>`, `ws://localhost:<port>`), names the servers `wrangler dev` serves. A build made with none of them is the committed constants above, so a shipped build never reads a local server.
 */
export const devOnline = (): boolean => process.env.EXPO_PUBLIC_ONLINE_DEV === "1";

/** The account server's origin the requests go to: the local one in a dev build, else `ACCOUNT_HOST`. */
export const accountOrigin = (): string => (devOnline() ? (process.env.EXPO_PUBLIC_ONLINE_DEV_ACCOUNT ?? ACCOUNT_HOST) : ACCOUNT_HOST);

/** The room server's origin the sockets open on: the local one in a dev build, else `ROOM_HOST`. */
export const roomOrigin = (): string => (devOnline() ? (process.env.EXPO_PUBLIC_ONLINE_DEV_ROOMS ?? ROOM_HOST) : ROOM_HOST);
