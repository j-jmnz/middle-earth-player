// What `pnpm webapp build` adds to the web export so Cloudflare serves it (docs/architecture.md, Web app): the `_headers` file, the list of dynamic
// pages the Worker reads (webapp/worker.ts) and the `.assetsignore` of what is not uploaded. Pure, so site.test.ts runs it.
import { contentSecurityPolicy } from "../../desktop/serve.ts";
import { ACCOUNT_SITE, ROOMS_SITE, STATS_SITE } from "../../desktop/policy.ts";
import { ITALIAN_BUCKET } from "../../src/screens/images/language/files.ts";
import { palette } from "../../src/screens/kit/palette.js";
import { OFFLINE_LIST_FILE, WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import { PAGE_CACHE } from "../../webapp/routes.ts";
import { ASSET_LINKS_FILE, LANGUAGE_FILES_FILE } from "../../webapp/sw/kinds.ts";
import { messages as onlineRoomWords } from "../../src/ui/words/messages/en/online-rooms.ts";

/** The room server (rooms/, docs/architecture.md, Room server): the web app's WebSocket to an online table. The address is the desktop policy's (one definition), re-exported here for the web build's policy and its test. */
export { ROOMS_SITE };

/**
 * The web app's CSP: the desktop's directives (one definition, desktop/serve.ts) with the web app's `connect-src`, which names the app's own origin and the RingsDB deck
 * import the account server (the Saves page's online save), the stats server (the count signal, game reports and totals) and the room server (an online table's WebSocket) and the Italian pictures' bucket (the page fetches one there in CORS mode when the player downloads them, src/screens/images/language/web-backend.ts), and no release address (the update check does not run here: src/ui/update/offer.ts, releaseChecksOffered), and `manifest-src` for the manifest.
 */
export const WEBAPP_CSP = contentSecurityPolicy({ connectSrc: `'self' https://ringsdb.com ${ACCOUNT_SITE} ${STATS_SITE} ${ROOMS_SITE} ${ITALIAN_BUCKET}`, extra: ["manifest-src 'self'"] });

/** Cloudflare's limit for one static asset. A larger file is not uploaded; the plan serves it from R2. */
export const ASSET_FILE_LIMIT = 25 * 1024 * 1024;
/** Cloudflare's limit of static assets for one Worker version on the paid plan. */
export const ASSET_COUNT_LIMIT = 100_000;

/** The headers every response carries, from the network and, with the same values, from the service worker's caches (webapp/sw/answer.ts). Names are lower case, as `Headers` reads them. */
export const SITE_HEADERS: readonly (readonly [name: string, value: string])[] = [
  ["cross-origin-opener-policy", "same-origin"],
  ["cross-origin-embedder-policy", "require-corp"],
  ["cross-origin-resource-policy", "same-origin"],
  ["content-security-policy", WEBAPP_CSP],
  ["x-content-type-options", "nosniff"],
  ["x-robots-tag", "noindex"],
];

/** Cloudflare's limit of rules in a `_headers` file. */
export const HEADER_RULE_LIMIT = 100;

const titleCase = (name: string) => name.replace(/(^|-)([a-z])/g, (_, dash: string, letter: string) => `${dash}${letter.toUpperCase()}`);

/**
 * The URL patterns of the export's pages, which the browser must ask the server about on every load: each page's path with and without its trailing slash, a parameter as `*`
 * (`table/[saveId].html` is `/table/*`), and the home page as `/`. The not-found page is never asked for by its own path, and a page in a group folder (`(tabs)`) is left out: the router's links name the page above it.
 */
export function pagePatterns(files: readonly string[]): string[] {
  const patterns = new Set<string>();
  for (const file of files) {
    if (!file.endsWith(".html") || file === "+not-found.html") continue;
    // A group folder (`(tabs)/cards.html`) is a copy of a page under its own path, which no link names.
    if (file.split("/").some((segment) => /^\(.*\)$/.test(segment))) continue;
    const route = file.replace(/\.html$/, "").split("/").map((segment) => (/^\[[^\]]+\]$/.test(segment) ? "*" : segment));
    if (route[route.length - 1] === "index") route.pop();
    const path = `/${route.join("/")}`;
    patterns.add(path);
    if (path !== "/" && !path.endsWith("*")) patterns.add(`${path}/`);
  }
  // A splat matches the empty run too, so `/settings/*` already holds `/settings/`: a path two blocks match would get the header twice.
  const splats = [...patterns].filter((pattern) => pattern.endsWith("*")).map((pattern) => pattern.slice(0, -1));
  return [...patterns].filter((pattern) => pattern.endsWith("*") || !splats.some((splat) => pattern.startsWith(splat))).sort();
}

/**
 * The `_headers` file. Safari has no COEP `credentialless`, so the page is isolated with `require-corp` (expo-sqlite's synchronous calls need SharedArrayBuffer), which
 * every file of the app's own origin passes. The CSP is the desktop's with the web app's `connect-src` (WEBAPP_CSP). The hashed files never change under their name, so a browser keeps
 * them for good; the service worker (it decides what the app runs) and the pages (they name the hashed files) are asked about on every load, never kept without asking.
 * A page also carries `no-transform` (PAGE_CACHE), so Cloudflare does not add its Web Analytics beacon to it: the CSP refuses that script, and PRIVACY.md says the site keeps no record of a visit.
 * `pages` is the export's HTML files.
 */
export function headersFile(pages: readonly string[] = []): string {
  const block = (pattern: string, lines: readonly string[]) => [pattern, ...lines.map((line) => `  ${line}`)].join("\n");
  const blocks = [
    block("/*", SITE_HEADERS.map(([name, value]) => `${titleCase(name)}: ${value}`)),
    block(`/${WORKER_FILE}`, ["Cache-Control: no-cache"]),
    block(`/${OFFLINE_LIST_FILE}`, ["Cache-Control: no-cache"]),
    ...pagePatterns(pages).map((pattern) => block(pattern, [`Cache-Control: ${PAGE_CACHE}`])),
    block("/_expo/static/*", ["Cache-Control: public, max-age=31536000, immutable"]),
    block("/assets/*", ["Cache-Control: public, max-age=31536000, immutable"]),
  ];
  if (blocks.length > HEADER_RULE_LIMIT) throw new Error(`${blocks.length} header rules, over Cloudflare's ${HEADER_RULE_LIMIT}`);
  return `${blocks.join("\n\n")}\n`;
}

/** The export's pages that have a parameter (`table/[saveId].html`), from its files' paths relative to the export, sorted. */
export function dynamicPages(files: readonly string[]): string[] {
  return files
    .map((file) => file.split("\\").join("/"))
    .filter((file) => file.endsWith(".html") && /(^|\/)\[[^\]/]+\]/.test(file))
    .sort();
}

export type SiteFile = { path: string; size: number };

/** The files Cloudflare cannot hold as static assets, largest first. */
export function oversize(files: readonly SiteFile[]): SiteFile[] {
  return files.filter((file) => file.size > ASSET_FILE_LIMIT).sort((a, b) => b.size - a.size);
}

/** The `.assetsignore` file: the oversize files and the browser scripts' stamp, one path for each line, rooted at the export. */
export function assetsIgnore(files: readonly SiteFile[]): string {
  return `${[".inputs-stamp", LANGUAGE_FILES_FILE, ...oversize(files).map((file) => `/${file.path}`)].join("\n")}\n`;
}

/** The icon iOS puts on the Home Screen, at the export's root. */
export const TOUCH_ICON = "apple-touch-icon.png";
/** The manifest, at the export's root. */
export const MANIFEST_FILE = "manifest.webmanifest";

/** The app's names (app.json `name`, and the title the Home Screen shows under the icon). */
export const APP_NAME = "Middle-Earth Player";
export const SHORT_NAME = "Middle-Earth";
/** The theme and the background colour: the design system's dark ground (src/screens/kit/palette.js, night), which the splash screen and the adaptive icon use too. */
export const GROUND = palette.night;

export type ManifestIcon = { src: string; sizes: string; type: "image/png"; purpose: "any" | "maskable" };

/** The manifest's icons and what each file is: the app's icon at 192 and 512 px, and the same art as maskable icons (its drawing stays inside the safe zone, the middle 80% circle). */
export const ICON_FILES: readonly { file: string; size: number; purpose: "any" | "maskable" }[] = [
  { file: "icon-192.png", size: 192, purpose: "any" },
  { file: "icon-512.png", size: 512, purpose: "any" },
  { file: "icon-maskable-192.png", size: 192, purpose: "maskable" },
  { file: "icon-maskable-512.png", size: 512, purpose: "maskable" },
];

/** The web app manifest. `id`, `start_url` and `scope` are the origin's root, so the app opens on its home page and one install covers the whole origin. */
export function manifest(): Record<string, unknown> {
  return {
    name: APP_NAME,
    short_name: SHORT_NAME,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: GROUND,
    background_color: GROUND,
    icons: ICON_FILES.map(({ file, size, purpose }): ManifestIcon => ({ src: `/${file}`, sizes: `${size}x${size}`, type: "image/png", purpose })),
  };
}

/** The manifest file's text. */
export function manifestFile(): string {
  return `${JSON.stringify(manifest(), null, 2)}\n`;
}

// What makes iOS open the page from the Home Screen as an app of its own (no Safari bars, its own storage), and what links the manifest
// (docs/architecture.md, Web app).
const HOME_SCREEN_TAGS = [
  '<meta name="apple-mobile-web-app-capable" content="yes"/>',
  '<meta name="mobile-web-app-capable" content="yes"/>',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black"/>',
  `<meta name="apple-mobile-web-app-title" content="${SHORT_NAME}"/>`,
  `<meta name="theme-color" content="${GROUND}"/>`,
  `<link rel="manifest" href="/${MANIFEST_FILE}"/>`,
  `<link rel="apple-touch-icon" href="/${TOUCH_ICON}"/>`,
].join("");

/** A page of the export with the Home Screen tags and the manifest link at the end of its head; a page that has them, or no head, is returned as it is. */
export function withHomeScreenTags(html: string): string {
  if (html.includes("apple-mobile-web-app-capable") || !html.includes("</head>")) return html;
  return html.replace("</head>", `${HOME_SCREEN_TAGS}</head>`);
}

/** The export's file of the invite link's route (`/online/<code>`). */
export const INVITE_PAGE_FILE = "online/[code].html";

/**
 * A plain English menu word of the online rooms' catalogue, read from its compiled messages. The build runs in plain Node, which cannot load the menu words' table (src/ui/words, whose imports
 * name no extension so that Metro picks a phone's file), and the static page has one language, English.
 */
function englishWord(key: string): string {
  const word = (onlineRoomWords as Record<string, unknown>)[key];
  if (!Array.isArray(word) || word.length !== 1 || typeof word[0] !== "string") throw new Error(`${key} is not a plain message in the English online-rooms catalogue`);
  return word[0];
}

const escapeAttribute = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * The invite page with the tags of the card a pasted link shows (Open Graph and Twitter): a title and a description. The export is static, so one page serves every room and the tags name no table: the account server's
 * public read of a room is not asked on a page load (docs/architecture.md, Online session, The invite). A page that has them, or no head, is returned as it is.
 */
export function withInviteCard(html: string): string {
  if (html.includes('property="og:title"') || !html.includes("</head>")) return html;
  const title = escapeAttribute(englishWord("onInInviteCardTitle"));
  const text = escapeAttribute(englishWord("onInInviteCardText"));
  const tags = [
    '<meta property="og:type" content="website"/>',
    `<meta property="og:site_name" content="Middle-Earth Player"/>`,
    `<meta property="og:title" content="${title}"/>`,
    `<meta property="og:description" content="${text}"/>`,
    '<meta name="twitter:card" content="summary"/>',
    `<meta name="twitter:title" content="${title}"/>`,
    `<meta name="twitter:description" content="${text}"/>`,
    `<meta name="description" content="${text}"/>`,
  ].join("");
  return html.replace("</head>", `${tags}</head>`);
}

/**
 * A page whose viewport tag has `viewport-fit=cover`, so the page runs under the notch and the Home indicator and the screens' safe-area insets (env(safe-area-inset-*))
 * hold the distances. A page that has it, or no head, is returned as it is; a page with no viewport tag gets one.
 */
export function withViewportFit(html: string): string {
  if (!html.includes("</head>")) return html;
  const tag = /<meta\s+name="viewport"\s+content="([^"]*)"\s*\/?>/.exec(html);
  if (!tag) return html.replace("</head>", '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/></head>');
  if (tag[1]?.includes("viewport-fit")) return html;
  return html.replace(tag[0], tag[0].replace(`content="${tag[1]}"`, `content="${tag[1]}, viewport-fit=cover"`));
}

export { ASSET_LINKS_FILE };

/** The app's Android package (`app.json`, `android.package`). */
export const ANDROID_PACKAGE = "com.middleearth.player";

/**
 * The text of `/.well-known/assetlinks.json`, which makes Android open `https://ringsplayer.app/online/*` in the app (the intent filter in `app.json`, `autoVerify`). `fingerprint` is the release certificate's SHA-256
 * (`ANDROID_CERT_SHA256`, docs/releasing.md, Android key), as the release prints it: 64 hex digits, with or without colons, in any case. Null while none is set, so the site has no file and Android verifies nothing;
 * a value that is no fingerprint throws, so a typo in the variable fails the build instead of a link that never verifies.
 */
export function assetLinks(fingerprint: string | undefined): string | null {
  const bare = (fingerprint ?? "").replace(/[\s:]/g, "");
  if (bare === "") return null;
  if (!/^[0-9a-fA-F]{64}$/.test(bare)) throw new Error("ANDROID_CERT_SHA256 is not a SHA-256 fingerprint: expected 64 hex digits, with or without colons");
  const pairs = bare.toUpperCase().match(/../g) ?? [];
  const links = [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: [pairs.join(":")] } }];
  return `${JSON.stringify(links, null, 2)}\n`;
}
