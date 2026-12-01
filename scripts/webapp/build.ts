// `pnpm webapp build`: the web export in webapp/build/web with what Cloudflare needs beside it (site.ts), ready for `npx wrangler deploy` in webapp/. It is the desktop's
// export (EXPO_PUBLIC_DESKTOP=1: every picture bundled, none fetched) with EXPO_PUBLIC_WEBAPP=1 (src/screens/nav/webapp.ts), until the web app's own pictures rule
// (docs/plans/pwa-iphone-ipad.md, Phase 1: the web app build).
// `--skip-assets` leaves the packs as they are, `--optional` lets a pack fail, `--skip-export` stages the export that is there, `--production` makes the permanent site's
// export: no test meter (its early script is left out, and the bundle is built unable to post to `/_meter`, EXPO_PUBLIC_WEBAPP_PRODUCTION=1).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { exportDesktopWeb, packAssets } from "../desktop/shell.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { ROUTES_PATH } from "../../webapp/routes.ts";
import { ASSET_COUNT_LIMIT, assetsIgnore, dynamicPages, EARLY_FILE, earlyScript, GROUND, headersFile, ICON_FILES, MANIFEST_FILE, manifestFile, oversize, TOUCH_ICON, withEarlyMeter, withHomeScreenTags, withViewportFit, type SiteFile } from "./site.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const WEB_DIR = path.join(ROOT, "webapp", "build", "web");
// What this script writes into the export; webapp/worker.ts reads the list at ROUTES_PATH.
const ROUTES_FILE = ROUTES_PATH.slice(1);
const ICON_SOURCE = path.join(ROOT, "assets", "images", "icon.png");
const WRITTEN = new Set(["_headers", ".assetsignore", ROUTES_FILE, TOUCH_ICON, EARLY_FILE, MANIFEST_FILE, ...ICON_FILES.map((icon) => icon.file)]);

function filesIn(dir: string, root: string, out: SiteFile[] = []): SiteFile[] {
  for (const name of readdirSync(dir).sort()) {
    const file = path.join(dir, name);
    const stat = statSync(file);
    if (stat.isDirectory()) filesIn(file, root, out);
    else out.push({ path: path.relative(root, file).split(path.sep).join("/"), size: stat.size });
  }
  return out;
}

// The Home Screen icon (180 px) and the manifest's icons, from the app's icon. Its art sits well inside the middle 80% circle, so the same picture serves the
// maskable icons, flattened on the ground colour in case a source ever has an alpha channel.
async function writeIcons(): Promise<void> {
  await sharp(ICON_SOURCE).resize(180, 180).png().toFile(path.join(WEB_DIR, TOUCH_ICON));
  for (const { file, size, purpose } of ICON_FILES) {
    const icon = sharp(ICON_SOURCE).resize(size, size);
    await (purpose === "maskable" ? icon.flatten({ background: GROUND }) : icon).png().toFile(path.join(WEB_DIR, file));
  }
}

// What the test meter's logs call this build: the commit it was made from and when (docs/development.md, The web app on Cloudflare).
function buildName(): string {
  let commit = "no-git";
  try {
    commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    // Not a checkout: the time alone names the build.
  }
  return `${commit} ${new Date().toISOString().slice(0, 16)}`;
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const production = args.includes("--production");
  if (!args.includes("--skip-export")) {
    if (!args.includes("--skip-assets")) packAssets(log, [], args.includes("--optional") ? ["--optional"] : []);
    exportDesktopWeb(log, { out: WEB_DIR, env: { EXPO_PUBLIC_WEBAPP: "1", EXPO_PUBLIC_WEBAPP_PRODUCTION: production ? "1" : "" } });
  }
  if (!existsSync(path.join(WEB_DIR, "index.html"))) throw new Error("webapp/build/web has no export; run pnpm webapp build without --skip-export");
  const files = filesIn(WEB_DIR, WEB_DIR).filter((file) => !WRITTEN.has(file.path));
  await writeIcons();
  // A stale early script from an earlier test build must not stay in a production export.
  rmSync(path.join(WEB_DIR, EARLY_FILE), { force: true });
  for (const file of files) {
    if (!file.path.endsWith(".html")) continue;
    const at = path.join(WEB_DIR, file.path);
    const html = readFileSync(at, "utf8");
    const page = withViewportFit(withHomeScreenTags(html));
    const tagged = production ? page : withEarlyMeter(page);
    if (tagged !== html) writeFileSync(at, tagged);
  }
  if (!production) writeFileSync(path.join(WEB_DIR, EARLY_FILE), earlyScript(buildName()));
  writeFileSync(path.join(WEB_DIR, MANIFEST_FILE), manifestFile());
  const pages = dynamicPages(files.map((file) => file.path));
  writeFileSync(path.join(WEB_DIR, "_headers"), headersFile());
  writeFileSync(path.join(WEB_DIR, ROUTES_FILE), `${JSON.stringify(pages)}\n`);
  writeFileSync(path.join(WEB_DIR, ".assetsignore"), assetsIgnore(files));
  const large = oversize(files);
  for (const file of large) log.warn(`${file.path} is ${bytes(file.size)}, over Cloudflare's 25 MiB for a static asset: it is not uploaded`);
  // The page list, the manifest, the icons and the early script (a test build) are assets too; `_headers` and `.assetsignore` are not.
  const count = files.length - large.length + 2 + 1 + ICON_FILES.length + (production ? 0 : 1);
  if (count > ASSET_COUNT_LIMIT) throw new Error(`${count} files, over Cloudflare's ${ASSET_COUNT_LIMIT} static assets for a Worker`);
  log.notice(`webapp${production ? " (production)" : ""}: ${count} files, ${bytes(files.reduce((sum, file) => sum + file.size, 0))}, ${pages.length} dynamic pages, ${large.length} left out, in webapp/build/web`);
}

await runScript("webapp:build", main);
