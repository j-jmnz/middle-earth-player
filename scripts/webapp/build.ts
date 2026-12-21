// `pnpm webapp build`: the web export in webapp/build/web with what Cloudflare needs beside it (site.ts), ready for `pnpm webapp deploy` (docs/releasing.md, Web app). It is the desktop's
// export (EXPO_PUBLIC_DESKTOP=1) with EXPO_PUBLIC_WEBAPP=1 (src/screens/nav/webapp.ts): every picture is bundled as a hashed file of the origin, and the page keeps the ones it needs
// on the device (docs/architecture.md, Web app, Pictures).
// `--skip-assets` leaves the packs as they are, `--optional` lets a pack fail, `--skip-export` stages the export that is there. `--stand-in-audio` bundles a tone for each sound and music file the
// checkout lacks, so `pnpm webapp smoke` plays the audio paths (stand-in-audio.ts); it is for a check, and `pnpm webapp deploy` refuses the export. The service worker (webapp/sw, worker-file.ts) is
// written last, from the files the export has then.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import { exportDesktopWeb, packAssets } from "../desktop/shell.ts";
import { bytes, runScript, type Log } from "../log.ts";
import { ROUTES_PATH } from "../../webapp/routes.ts";
import { LANGUAGE_FILES_FILE } from "../../webapp/sw/kinds.ts";
import { GERMAN_FILES } from "../../src/screens/images/language/de.ts";
import { SPANISH_FILES } from "../../src/screens/images/language/es.ts";
import { FAN_MADE_FILES } from "../../src/screens/images/fan-made/list.ts";
import { OFFLINE_LIST_FILE, WORKER_FILE } from "../../src/ui/web/offline-cache.ts";
import { BIG_FILES_FILE, bigFileList, bigFilesText } from "./big-files.ts";
import { filesIn } from "./export-files.ts";
import { ASK_VARIABLE } from "../build/pack-fan-made.ts";
import { loadFanMade, loadSourcedFanMade } from "./fan-made-data.ts";
import { offlineList } from "./offline-list.ts";
import { removeStandIns, writeStandIns } from "./stand-in-audio.ts";
import { writeServiceWorker } from "./worker-file.ts";
import { ASSET_COUNT_LIMIT, assetLinks, ASSET_LINKS_FILE, assetsIgnore, dynamicPages, GROUND, headersFile, ICON_FILES, INVITE_PAGE_FILE, MANIFEST_FILE, manifestFile, oversize, TOUCH_ICON, withHomeScreenTags, withInviteCard, withViewportFit } from "./site.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const WEB_DIR = path.join(ROOT, "webapp", "build", "web");
// What this script writes into the export; webapp/worker.ts reads the list at ROUTES_PATH.
const ROUTES_FILE = ROUTES_PATH.slice(1);
const ICON_SOURCE = path.join(ROOT, "assets", "images", "icon.png");
const WRITTEN = new Set(["_headers", ASSET_LINKS_FILE, ".assetsignore", ROUTES_FILE, BIG_FILES_FILE, WORKER_FILE, OFFLINE_LIST_FILE, LANGUAGE_FILES_FILE, TOUCH_ICON, MANIFEST_FILE, ...ICON_FILES.map((icon) => icon.file)]);

// The Home Screen icon (180 px) and the manifest's icons, from the app's icon. Its art sits well inside the middle 80% circle, so the same picture serves the
// maskable icons, flattened on the ground colour in case a source ever has an alpha channel.
async function writeIcons(dir: string): Promise<void> {
  await sharp(ICON_SOURCE).resize(180, 180).png().toFile(path.join(dir, TOUCH_ICON));
  for (const { file, size, purpose } of ICON_FILES) {
    const icon = sharp(ICON_SOURCE).resize(size, size);
    await (purpose === "maskable" ? icon.flatten({ background: GROUND }) : icon).png().toFile(path.join(dir, file));
  }
}

async function main(log: Log): Promise<void> {
  const args = process.argv.slice(2);
  const dir = WEB_DIR;
  const shown = path.relative(ROOT, dir).split(path.sep).join("/");
  if (!args.includes("--skip-export")) {
    if (!args.includes("--skip-assets")) packAssets(log, [], args.includes("--optional") ? ["--optional"] : []);
    // With the flag the export bundles stand-ins for the sounds and music the checkout lacks, so the smoke runs the audio paths too (stand-in-audio.ts); they are removed after the export.
    const standIns = args.includes("--stand-in-audio") ? writeStandIns() : [];
    if (standIns.length > 0) log.notice(`${standIns.length} stand-in sound and music files in the export: it is for a check and cannot be deployed`);
    try {
      exportDesktopWeb(log, { out: dir, env: { EXPO_PUBLIC_WEBAPP: "1" } });
    } finally {
      removeStandIns(standIns);
    }
  }
  if (!existsSync(path.join(dir, "index.html"))) throw new Error(`${shown} has no export; run pnpm webapp build without --skip-export`);
  const files = filesIn(dir).filter((file) => !WRITTEN.has(file.path));
  await writeIcons(dir);
  for (const file of files) {
    if (!file.path.endsWith(".html")) continue;
    const at = path.join(dir, file.path);
    const html = readFileSync(at, "utf8");
    const base = withViewportFit(withHomeScreenTags(html));
    const tagged = file.path === INVITE_PAGE_FILE ? withInviteCard(base) : base;
    if (tagged !== html) writeFileSync(at, tagged);
  }
  writeFileSync(path.join(dir, MANIFEST_FILE), manifestFile());
  // The Android app link's proof (docs/releasing.md, Web app): the release certificate's fingerprint from the repository variable ANDROID_CERT_SHA256. With none, the site has no file and Android does not verify the link.
  const links = assetLinks(process.env.ANDROID_CERT_SHA256);
  if (links) {
    mkdirSync(path.join(dir, path.dirname(ASSET_LINKS_FILE)), { recursive: true });
    writeFileSync(path.join(dir, ASSET_LINKS_FILE), links);
  } else {
    rmSync(path.join(dir, ASSET_LINKS_FILE), { force: true });
    log.notice(`ANDROID_CERT_SHA256 is not set: ${ASSET_LINKS_FILE} is not written, so Android does not verify the invite link`);
  }
  const pages = dynamicPages(files.map((file) => file.path));
  writeFileSync(path.join(dir, "_headers"), headersFile(files.map((file) => file.path)));
  writeFileSync(path.join(dir, ROUTES_FILE), `${JSON.stringify(pages)}\n`);
  writeFileSync(path.join(dir, ".assetsignore"), assetsIgnore(files));
  // A file over Cloudflare's limit is no static asset (.assetsignore): the Worker answers its path from R2 on the same origin (webapp/big-files.ts), so it is a file of the site like
  // any other. The list names it, with the hash `pnpm webapp deploy` stores it under.
  const large = oversize(files);
  writeFileSync(path.join(dir, BIG_FILES_FILE), bigFilesText(await bigFileList(dir, large)));
  // The sizes of the large files the page downloads (the picture queue), the oversize ones too. A shell file: the worker keeps it at install.
  // A fan-made picture is in no bundle and no file of the export: the list names it by its hash, with the size of its pinned file in `.cache/pictures` (the build fails, naming the sync command, when it is not there).
  // A release's build (PACK_FAN_MADE=1) runs on an empty cache: it lists the pictures of the pack's download list from its rows, takes each other file from the site or its source first
  // (fan-made-data.ts, loadSourcedFanMade), and still lists every pinned picture.
  const fanMade = process.env[ASK_VARIABLE] === "1" ? await loadSourcedFanMade(log, FAN_MADE_FILES) : loadFanMade();
  if (fanMade.shared.length > 0) log.warn(`${fanMade.shared.length} fan-made pictures have the same bytes as another one's, which holds their file: ${fanMade.shared.join(", ")} draw as text`);
  writeFileSync(path.join(dir, OFFLINE_LIST_FILE), `${JSON.stringify(offlineList(files, fanMade))}\n`);
  // The Spanish and German pictures are in no bundle and no file of the export: the Worker answers them from their bucket (webapp/language.ts). The lists this build holds go beside the export,
  // never served, so `pnpm webapp deploy` binds the bucket only when one is listed.
  writeFileSync(path.join(dir, LANGUAGE_FILES_FILE), `${JSON.stringify({ es: SPANISH_FILES.map((row) => row.sha256), de: GERMAN_FILES.map((row) => row.sha256) })}\n`);
  for (const file of large) log.notice(`${file.path} is ${bytes(file.size)}, over Cloudflare's 25 MiB for a static asset: it is served from R2`);
  // The worker holds the export as it is now: the written files (the manifest, the icons, the page list) are in it, so it is written last.
  const { config, size } = await writeServiceWorker(dir, filesIn(dir).filter((file) => file.path !== WORKER_FILE), pages);
  const shellSize = config.shell.reduce((sum, file) => sum + file.size, 0);
  // The page list, the list of big files, the manifest, the icons, the sizes list and the worker are assets too; `_headers` and `.assetsignore` are not.
  const count = files.length - large.length + 6 + ICON_FILES.length;
  if (count > ASSET_COUNT_LIMIT) throw new Error(`${count} files, over Cloudflare's ${ASSET_COUNT_LIMIT} static assets for a Worker`);
  log.notice(
    `webapp: ${count} files, ${bytes(files.reduce((sum, file) => sum + file.size, 0))}, ${pages.length} dynamic pages, ${large.length} from R2, in ${shown}; ` +
      `service worker ${config.version} (${bytes(size)}): shell ${config.shell.length} files, ${bytes(shellSize)}, large files ${config.files.split("\n").filter(Boolean).length}`,
  );
}

await runScript("webapp:build", main);
