// What the desktop app may reach and open (docs/architecture.md, Desktop, Policy: the only requests that leave the computer are the RingsDB deck import, the
// once-a-day update check, the pictures the player downloads (the site's and the Italian bucket's) and, once a player signed in, the account server and the room server's WebSocket, and the stats server's count signal, game report and totals). Pure, so
// desktop/policy.test.ts runs it; desktop/main.ts applies it to the session, to navigation, to new windows and to permission requests.
import { APP_HOST, APP_SCHEME } from "./identity.ts";

/** The RingsDB endpoints the deck import calls (src/screens/deck/import.ts, ringsDbUrl and the card lookup): the public API, and the deck load of a shared deck. */
export const RINGSDB_PATHS: readonly string[] = ["https://ringsdb.com/api/public/", "https://ringsdb.com/api/oauth2/deck/load/"];

/** The update check's one request (src/ui/update/offer.ts, LATEST_RELEASE_URL; desktop/ imports nothing from src/, so the test holds the two equal): this exact URL, no other GitHub API path. */
export const LATEST_RELEASE_URL = "https://api.github.com/repos/j-jmnz/middle-earth-player/releases/latest";

/**
 * The update server (docs/architecture.md, Updates for installed apps): the shell, never the page, asks it for the newest desktop export. Exactly three kinds of address: the manifest, its signature and one
 * file by its SHA-256, over https on its host with no port, credentials, query or fragment. The phone's address (app.config.js, UPDATES_URL) is the same host, at another path.
 */
export const UPDATES_SITE = "https://updates.ringsplayer.app";
export const UPDATE_MANIFEST_URL = `${UPDATES_SITE}/desktop/latest.json`;
export const UPDATE_SIGNATURE_URL = `${UPDATES_SITE}/desktop/latest.sig`;
const UPDATE_FILES = "/desktop/files/";

/** The address of one file of the update, by its SHA-256. */
export const updateFileUrl = (sha256: string): string => `${UPDATES_SITE}${UPDATE_FILES}${sha256}`;

/** Whether `url` is one of the update server's three addresses. */
export function isUpdateUrl(url: URL): boolean {
  if (url.protocol !== "https:" || url.hostname !== new URL(UPDATES_SITE).hostname || url.port !== "" || url.username !== "" || url.password !== "" || url.search !== "" || url.hash !== "") return false;
  return url.pathname === new URL(UPDATE_MANIFEST_URL).pathname || url.pathname === new URL(UPDATE_SIGNATURE_URL).pathname || (url.pathname.startsWith(UPDATE_FILES) && isSha256(url.pathname.slice(UPDATE_FILES.length)));
}

/**
 * The fan-made pictures' one address (src/screens/images/fan-made/files.ts, `FAN_MADE_SITE` and `FAN_MADE_PATH`, which policy.test.ts holds equal): the site's permanent origin, `/fan-made/` and a SHA-256 in lowercase hex. The main
 * process asks it when the player starts a fan-made download (desktop/fan-made.ts); no other path of the site, no other host and no query or fragment is permitted.
 */
export const FAN_MADE_SITE = "https://ringsplayer.app";
export const FAN_MADE_PATH = "/fan-made/";
const SHA256 = /^[0-9a-f]{64}$/;

/** Whether a string is a lowercase hex SHA-256. */
export const isSha256 = (value: string): boolean => SHA256.test(value);

/** The address of one fan-made picture. */
export const fanMadeUrl = (sha256: string): string => `${FAN_MADE_SITE}${FAN_MADE_PATH}${sha256}`;

/** Whether `url` is exactly the address of a fan-made picture: https on the site's host, no port, credentials, query or fragment. */
export function isFanMadeUrl(url: URL): boolean {
  return url.protocol === "https:" && url.hostname === new URL(FAN_MADE_SITE).hostname && url.port === "" && url.username === "" && url.password === "" && url.search === "" && url.hash === "" && url.pathname.startsWith(FAN_MADE_PATH) && isSha256(url.pathname.slice(FAN_MADE_PATH.length));
}

/**
 * The account server (src/screens/account/host.ts and api.ts, which policy.test.ts holds equal): the calls the Saves page makes once the player signed in, each by method-free path. A request to the
 * host is allowed only on one of these exact paths, over https with no port and no credentials. The sign-in itself is not a request of the window: it opens in the system browser (`allowExternal`).
 */
export const ACCOUNT_SITE = "https://account.ringsplayer.app";
export const ACCOUNT_API_PATHS: readonly string[] = ["/session", "/session/link", "/account/join", "/account", "/save", "/save/file", "/save/previous", "/feats", "/feats/post", "/feats/posts", "/profile", "/profile/name", "/profile/remind", "/profile/tell", "/rooms/remind", "/rooms/ticket", "/rooms/resolve", "/rooms", "/rooms/public", "/rooms/preview", "/blocks"];
const SIGN_IN_PATH = /^\/sign-in\/(google|discord)$/;
// The desktop signs in with `return=poll`, whose page shows a code to type: the app sends no `place`, so the query allows none.
const SIGN_IN_QUERY_KEYS: readonly string[] = ["challenge", "return", "link"];

function isAccountHost(url: URL): boolean {
  return url.protocol === "https:" && url.hostname === new URL(ACCOUNT_SITE).hostname && url.port === "" && url.username === "" && url.password === "" && url.hash === "";
}

/** Whether `url` is one call of the account server's API: its host, an exact path of `ACCOUNT_API_PATHS`, and no fragment (the upload's query is the one the client writes). */
export function isAccountApiUrl(url: URL): boolean {
  return isAccountHost(url) && ACCOUNT_API_PATHS.includes(url.pathname);
}

/** Whether `url` is the sign-in address the system browser may open: `/sign-in/google` or `/sign-in/discord` on the account host with only a challenge, a return kind and a link code in its query. */
export function isAccountSignInUrl(url: URL): boolean {
  if (!isAccountHost(url) || !SIGN_IN_PATH.test(url.pathname)) return false;
  const keys = [...url.searchParams.keys()];
  return keys.length > 0 && keys.every((key) => SIGN_IN_QUERY_KEYS.includes(key)) && new Set(keys).size === keys.length && url.searchParams.has("challenge") && url.searchParams.has("return");
}

/**
 * The room server (src/screens/account/host.ts, `ROOM_HOST`, and src/screens/online/socket.ts, which policy.test.ts holds equal): the WebSocket of an online table. A socket opens on `/open` (a host's first) or on `/room/<code>` (any other) with one
 * `ticket` in the query, over wss with no port and no credentials; no other path of the host, no other query key and no fragment is permitted.
 */
export const ROOMS_SITE = "wss://rooms.ringsplayer.app";
const ROOM_SOCKET_PATH = /^\/(?:open|room\/[A-Za-z0-9_-]{22})$/;
const TICKET = /^[A-Za-z0-9_-]{1,200}$/;

/** Whether `url` is the address of one socket of the room server: its host over wss, an exact path, and a query of one `ticket`. */
export function isRoomSocketUrl(url: URL): boolean {
  if (url.protocol !== "wss:" || url.hostname !== new URL(ROOMS_SITE).hostname || url.port !== "" || url.username !== "" || url.password !== "" || url.hash !== "") return false;
  if (!ROOM_SOCKET_PATH.test(url.pathname)) return false;
  const keys = [...url.searchParams.keys()];
  return keys.length === 1 && keys[0] === "ticket" && TICKET.test(url.searchParams.get("ticket") ?? "");
}

/**
 * The stats server (src/screens/stats/host.ts and api.ts, which policy.test.ts holds equal): the three calls the app makes, each by method-free path: the count signal, a report of finished games and the totals. A request
 * to the host is allowed only on one of these exact paths, over https with no port and no credentials.
 */
export const STATS_SITE = "https://stats.ringsplayer.app";
export const STATS_API_PATHS: readonly string[] = ["/signal", "/report", "/totals"];

/** Whether `url` is one call of the stats server: its host, an exact path of `STATS_API_PATHS`, no port, credentials, query or fragment. */
export function isStatsApiUrl(url: URL): boolean {
  return url.protocol === "https:" && url.hostname === new URL(STATS_SITE).hostname && url.port === "" && url.username === "" && url.password === "" && url.search === "" && url.hash === "" && STATS_API_PATHS.includes(url.pathname);
}

/**
 * The official pictures' address in a build that downloads them (src/screens/images/official/files.ts, `OFFICIAL_SITE` and `OFFICIAL_PATH`, which policy.test.ts holds equal): the site's permanent origin, the
 * folder of its packed pictures and one file name, `<key>.<md5>.<jpg|png>`. The main process asks it for a listed picture (desktop/fan-made.ts, `officialAddress`); no other path of the site is permitted.
 */
export const OFFICIAL_PATH = "/assets/assets/scans/";
const PICTURE_NAME = /^[0-9A-Za-z][0-9A-Za-z._-]*\.[0-9a-f]{32}\.(?:jpg|png)$/;

/** Whether a string is a picture's file name on the site: no slash, an MD5 before the extension. */
export const isPictureName = (value: string): boolean => PICTURE_NAME.test(value);

/** The address of one official picture. */
export const officialUrl = (name: string): string => `${FAN_MADE_SITE}${OFFICIAL_PATH}${name}`;

/** Whether `url` is exactly the address of an official picture: https on the site's host, no port, credentials, query or fragment. */
export function isOfficialUrl(url: URL): boolean {
  return url.protocol === "https:" && url.hostname === new URL(FAN_MADE_SITE).hostname && url.port === "" && url.username === "" && url.password === "" && url.search === "" && url.hash === "" && url.pathname.startsWith(OFFICIAL_PATH) && isPictureName(url.pathname.slice(OFFICIAL_PATH.length));
}

/** Where the page reads a kept official picture, on its own origin (src/screens/images/official/backend.canvaskit.ts, `PICTURES_PATH`, which policy.test.ts holds equal). */
export const PICTURES_PATH = "/pictures/";

/**
 * The Italian pictures' one address (src/screens/images/language/files.ts, `ITALIAN_BUCKET`, `languageUrl` and `LANGUAGE_PICTURES_PATH`, which policy.test.ts holds equal): the owner's bucket and an object path of the one form
 * `<folder>/<code>[A|B].jpg`, the folder being the code without its last three digits. The main process asks it for a listed picture when the player taps Download under Italiano (desktop/fan-made.ts, `languageAddress`).
 */
export const LANGUAGE_BUCKET = "https://il-signore-degli-anelli-lcg.s3.eu-north-1.amazonaws.com";
const LANGUAGE_PATH = /^(\d{2,4})\/(\d{5,7})[AB]?\.jpg$/;

/** Whether a string is an object's path on the bucket in the one form asked. */
export function isLanguagePath(path: string): boolean {
  const match = LANGUAGE_PATH.exec(path);
  return match !== null && match[2]?.slice(0, -3) === match[1];
}

/** The address of one Italian picture, or null for a path of any other form. */
export const languageUrl = (path: string): string | null => (isLanguagePath(path) ? `${LANGUAGE_BUCKET}/${path}` : null);

/** Whether `url` is exactly the address of an Italian picture: https on the bucket's host, no port, credentials, query or fragment. */
export function isLanguageUrl(url: URL): boolean {
  return url.protocol === "https:" && url.hostname === new URL(LANGUAGE_BUCKET).hostname && url.port === "" && url.username === "" && url.password === "" && url.search === "" && url.hash === "" && url.pathname.startsWith("/") && isLanguagePath(url.pathname.slice(1));
}

/** Where the page reads a kept Italian picture, on its own origin (src/screens/images/language/files.ts, `LANGUAGE_PICTURES_PATH`, which policy.test.ts holds equal). */
export const LANGUAGE_PICTURES_PATH = "/pictures-it/";

/**
 * The Spanish and German pictures' address (src/screens/images/language/files.ts, `siteUrl`, `SITE_PICTURES_PATH` and `picturesPathOf`, which policy.test.ts holds equal): the site's permanent origin and
 * `/pictures/<language>/<sha256>`, the language `es` or `de` and a lower-case 64-digit hash. The main process asks it for a listed picture when the player taps Download under Español or Deutsch
 * (desktop/fan-made.ts, `siteAddress`); the page reads a kept one at `/pictures-<language>/<sha256>`.
 */
export const SITE_LANGUAGES = ["es", "de"] as const;
export type SiteLanguage = (typeof SITE_LANGUAGES)[number];
export const SITE_PICTURES_PATH = "/pictures/";

/** Whether a value is one of the two site languages. */
export const isSiteLanguage = (value: unknown): value is SiteLanguage => SITE_LANGUAGES.some((language) => language === value);

/** The address of one Spanish or German picture. */
export const siteLanguageUrl = (language: SiteLanguage, sha256: string): string => `${FAN_MADE_SITE}${SITE_PICTURES_PATH}${language}/${sha256}`;

/** Whether `url` is exactly the address of a Spanish or German picture: https on the site's host, no port, credentials, query or fragment, one language and a SHA-256. */
export function isSiteLanguageUrl(url: URL): boolean {
  if (url.protocol !== "https:" || url.hostname !== new URL(FAN_MADE_SITE).hostname || url.port !== "" || url.username !== "" || url.password !== "" || url.search !== "" || url.hash !== "") return false;
  if (!url.pathname.startsWith(SITE_PICTURES_PATH)) return false;
  const [language, hash, ...rest] = url.pathname.slice(SITE_PICTURES_PATH.length).split("/");
  return rest.length === 0 && isSiteLanguage(language) && hash !== undefined && isSha256(hash);
}

/** Where the page reads a kept Spanish or German picture, on its own origin. */
export const sitePicturesPath = (language: SiteLanguage): string => `/pictures-${language}/`;

/** The development server `pnpm desktop dev` loads; allowed only then. */
export const DEV_ORIGIN = "http://localhost:8081";

// The pages Settings opens in the browser (src/screens/settings/links.ts): the project's GitHub, and the fan-made publisher's site and support page
// (src/catalog/publishers.ts; desktop/ imports nothing from src/, so policy.test.ts holds the two equal).
export const PUBLISHER_PAGES: readonly string[] = ["https://alongextendedparty.com/", "https://alongextendedparty.com/support-us/"];
/** The project's Discord invite (README, Get involved), which a feat's share sheet opens for a player who is not in the server (src/screens/feats/share/discord-words.ts, `INVITE_URL`, which policy.test.ts holds equal). */
export const DISCORD_INVITE = "https://discord.gg/9tY2jVy32";
// A post in the project's server, which the share sheet's See the post opens after a post (src/campaign/feats/share/post.ts, `postLink`): a message of a channel of a server on discord.com, by ids, and nothing else there.
const DISCORD_POST = /^https:\/\/discord\.com\/channels\/\d{5,25}\/\d{5,25}\/\d{5,25}$/;
/** Whether an address is a post on Discord. */
export const isDiscordPost = (url: string): boolean => DISCORD_POST.test(url);
const GITHUB_HOST = "github.com";
const GITHUB_PROJECT = "/j-jmnz/middle-earth-player";

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

// Node's URL gives a custom scheme the origin "null", so the scheme and the host are compared themselves.
function isApp(url: URL): boolean {
  return url.protocol === `${APP_SCHEME}:` && url.host === APP_HOST && url.username === "" && url.password === "";
}

/** Whether a request may go out: the bundle, a data or blob URL (no network), a RingsDB deck endpoint, the update check, one fan-made, official, Italian, Spanish or German picture's address, a call of the account server's API, one socket of the room server, one of the stats server's three, and in development the Metro server. */
export function allowRequest(url: string, dev: boolean): boolean {
  const parsed = parse(url);
  if (parsed === null) return false;
  if (parsed.protocol === "data:" || parsed.protocol === "blob:") return true;
  if (isApp(parsed)) return true;
  if (dev && (parsed.origin === DEV_ORIGIN || parsed.origin === DEV_ORIGIN.replace("http:", "ws:"))) return true;
  if (isRoomSocketUrl(parsed)) return true;
  if (parsed.protocol !== "https:" || parsed.username !== "" || parsed.password !== "") return false;
  return parsed.href === LATEST_RELEASE_URL || RINGSDB_PATHS.some((prefix) => parsed.href.startsWith(prefix)) || isFanMadeUrl(parsed) || isOfficialUrl(parsed) || isLanguageUrl(parsed) || isSiteLanguageUrl(parsed) || isUpdateUrl(parsed) || isAccountApiUrl(parsed) || isStatsApiUrl(parsed);
}

/** Whether the window may navigate to a URL: only within the app's origin (and the dev server in development). */
export function allowNavigation(url: string, dev: boolean): boolean {
  const parsed = parse(url);
  return parsed !== null && (isApp(parsed) || (dev && parsed.origin === DEV_ORIGIN));
}

/** Whether a link the page opens in a new window goes to the system browser: https, on the project's GitHub page, one of the publisher's two pages, the project's Discord invite or the account server's sign-in address, with no credentials. */
export function allowExternal(url: string): boolean {
  const parsed = parse(url);
  // Plain https with no port and no credentials, for the publisher's pages and for GitHub alike.
  if (parsed === null || parsed.protocol !== "https:" || parsed.port !== "" || parsed.username !== "" || parsed.password !== "") return false;
  if (isAccountSignInUrl(parsed)) return true;
  if (PUBLISHER_PAGES.includes(parsed.href) || parsed.href === DISCORD_INVITE || isDiscordPost(parsed.href)) return true;
  if (parsed.hostname !== GITHUB_HOST) return false;
  return parsed.pathname === GITHUB_PROJECT || parsed.pathname.startsWith(`${GITHUB_PROJECT}/`);
}

/**
 * Every permission request (camera, microphone, geolocation, clipboard read, ...) is denied but two: notifications (the online table's Notify switch, src/play/chrome/settings-platform.canvaskit.ts, asked when the player turns it on)
 * and the sanitized clipboard write (text or a PNG),
 * which the table's Copy game state and a feat's Copy text use for text (src/screens/table/clipboard.ts) and a share card's Share picture uses for the image
 * (src/screens/feats/share/send-picture.ts), each when the player taps it. The app never reads the clipboard.
 */
export function allowPermission(permission?: string): boolean {
  return permission === "clipboard-sanitized-write" || permission === "notifications";
}
