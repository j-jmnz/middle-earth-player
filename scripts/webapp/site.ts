// What `pnpm webapp build` adds to the web export so Cloudflare serves it (docs/plans/pwa-iphone-ipad.md, Cloudflare fit): the `_headers` file, the list of dynamic
// pages the Worker reads (webapp/worker.ts) and the `.assetsignore` of what is not uploaded. Pure, so site.test.ts runs it.
import { contentSecurityPolicy } from "../../desktop/serve.ts";
import { palette } from "../../src/screens/kit/palette.js";

/**
 * The web app's CSP: the desktop's directives (one definition, desktop/serve.ts) with the web app's `connect-src`, which names the app's own origin and the RingsDB deck
 * import and no release address (the update check does not run here: src/ui/update/offer.ts, releaseChecksOffered), and `manifest-src` for the manifest.
 */
export const WEBAPP_CSP = contentSecurityPolicy({ connectSrc: "'self' https://ringsdb.com", extra: ["manifest-src 'self'"] });

/** Cloudflare's limit for one static asset. A larger file is not uploaded; the plan serves it from R2. */
export const ASSET_FILE_LIMIT = 25 * 1024 * 1024;
/** Cloudflare's limit of static assets for one Worker version on the paid plan. */
export const ASSET_COUNT_LIMIT = 100_000;

/**
 * The `_headers` file. Safari has no COEP `credentialless`, so the page is isolated with `require-corp` (expo-sqlite's synchronous calls need SharedArrayBuffer), which
 * every file of the app's own origin passes. The CSP is the desktop's with the web app's `connect-src` (WEBAPP_CSP). The hashed files never change under their name, so a browser keeps them for good.
 */
export function headersFile(): string {
  const all = [
    "Cross-Origin-Opener-Policy: same-origin",
    "Cross-Origin-Embedder-Policy: require-corp",
    "Cross-Origin-Resource-Policy: same-origin",
    `Content-Security-Policy: ${WEBAPP_CSP}`,
    "X-Content-Type-Options: nosniff",
    "X-Robots-Tag: noindex",
  ];
  const immutable = ["Cache-Control: public, max-age=31536000, immutable"];
  const block = (pattern: string, lines: readonly string[]) => [pattern, ...lines.map((line) => `  ${line}`)].join("\n");
  return `${[block("/*", all), block("/_expo/static/*", immutable), block("/assets/*", immutable)].join("\n\n")}\n`;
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
  return `${[".inputs-stamp", ...oversize(files).map((file) => `/${file.path}`)].join("\n")}\n`;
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
// (docs/plans/pwa-iphone-ipad.md, Phase 1: the web app build).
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
