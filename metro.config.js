const fs = require("node:fs");
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const { FINGERPRINT_ENV, fingerprintAppManifest } = require("./scripts/metro/vary-app-manifest.cjs");

// The fingerprint of the app config the web build inlines, which the transform cache reads for the files that inline it
// (scripts/metro/vary-app-manifest.cjs). Set before Metro starts its workers, so the workers and the cache read the same value.
process.env[FINGERPRINT_ENV] = fingerprintAppManifest(__dirname);

const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push("sql");

for (const extension of ["wasm", "pdf"]) {
  if (!config.resolver.assetExts.includes(extension)) config.resolver.assetExts.push(extension);
}

// The booklet PDFs are not in git. `pnpm assets booklets` writes them and a map that requires them to assets/booklets
// (gitignored; not a dot directory, which iOS would copy into the app as a hidden folder);
// when that map exists, it is bundled in place of the empty stub in src/screens/booklets.
const bookletStub = path.join(__dirname, "src/screens/booklets/bundled-map.ts");
const bookletMap = path.join(__dirname, "assets/booklets/bundled-map.ts");
// Said once per Metro start, so a bundle without the books is never a surprise.
console.log(
  fs.existsSync(bookletMap)
    ? "booklets: bundling the packed PDFs from assets/booklets"
    : "booklets: not packed, so this bundle carries none. Run pnpm assets booklets, then restart Metro with --clear.",
);
// The web has no native module for the booklet reader: `booklet-pdf` resolves to the pdf.js reader on the web platform only
// (src/screens/booklets/web/pdf-module.ts), so the screens that import it need no web branch and the phone's bundle never sees it.
const webBookletPdf = path.join(__dirname, "src/screens/booklets/web/pdf-module.ts");
// The phone's files are never edited for the desktop (.claude/rules, phone-only files), and neither is a shared file's phone path. Where the web needs more than they
// do, the web platform serves `X.canvaskit.ts(x)` in place of `X.native.ts(x)` or `X.ts(x)`, from beside it or from a `web` folder beside it, and that file imports the
// phone's without the file extension (a request from the variant itself is not redirected; Metro keeps one answer for a specifier a folder asks twice, so the variant must
// ask in other words than the phone's own importers do; scripts/checks/web-copies.test.ts holds that). `variants` remembers which variants exist: adding or deleting a `.canvaskit` file needs a Metro restart.
const variants = new Map();
const canvaskitOf = (filePath) => {
  if (!variants.has(filePath)) {
    const name = path.basename(filePath).replace(/(\.native)?\.(tsx?)$/, ".canvaskit.$2");
    const found = name === path.basename(filePath) ? [] : [path.join(path.dirname(filePath), name), path.join(path.dirname(filePath), "web", name)];
    variants.set(filePath, found.find((file) => fs.existsSync(file)) ?? null);
  }
  return variants.get(filePath);
};
// expo-sqlite's synchronous call gives up after a count of spins, which a slow OPFS flush outlasts on a recent Chromium, so the web waits on a wall-clock deadline instead:
// a copy of its WorkerChannel.ts (src/screens/data/web/worker-channel.ts, held to the original by scripts/checks/web-copies.test.ts) replaces it for every importer on the web.
const webWorkerChannel = path.join(__dirname, "src/screens/data/web/worker-channel.ts");
const sqliteWorkerChannel = /[\\/]expo-sqlite[\\/]web[\\/]WorkerChannel\.ts$/;
// The web app's build keeps its databases in memory, so expo-sqlite's worker gets a memory file system in place of the one that holds files in the origin's
// private file storage (src/screens/data/web/memory-vfs.js says why). The variable is the one `pnpm webapp build` sets; every other build keeps expo-sqlite's.
const webAppMemoryVfs = path.join(__dirname, "src/screens/data/web/memory-vfs.js");
const sqliteAccessHandlePool = /[\\/]expo-sqlite[\\/]web[\\/]wa-sqlite[\\/]AccessHandlePoolVFS\.js$/;
const webAppBuild = process.env.EXPO_PUBLIC_WEBAPP === "1";
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "booklet-pdf") return { type: "sourceFile", filePath: webBookletPdf };
  const resolved = (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
  if (platform === "web" && resolved.type === "sourceFile" && sqliteWorkerChannel.test(resolved.filePath)) return { type: "sourceFile", filePath: webWorkerChannel };
  if (webAppBuild && platform === "web" && resolved.type === "sourceFile" && sqliteAccessHandlePool.test(resolved.filePath)) return { type: "sourceFile", filePath: webAppMemoryVfs };
  if (platform === "web" && resolved.type === "sourceFile") {
    const web = canvaskitOf(resolved.filePath);
    if (web && web !== context.originModulePath) return { type: "sourceFile", filePath: web };
  }
  if (resolved.type === "sourceFile" && resolved.filePath === bookletStub && fs.existsSync(bookletMap)) {
    return { type: "sourceFile", filePath: bookletMap };
  }
  return resolved;
};

// The Electron shell (desktop/) is not part of the app's bundle, and its build folders hold a web export of about a gigabyte that Metro must not watch.
// The web app's Worker (webapp/) is outside the bundle too, and its build folder holds the same export.
const outsideFolders = ["desktop", "webapp"].map((folder) => path.join(__dirname, folder).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const outsideFiles = outsideFolders.map((folder) => new RegExp(`^${folder}[/\\\\].*`));
config.resolver.blockList = [...[config.resolver.blockList ?? []].flat(), ...outsideFiles];

const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhancedMiddleware = enhanceMiddleware
    ? enhanceMiddleware(middleware, metroServer)
    : middleware;
  return (req, res, next) => {
    res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = withNativeWind(config, { input: "./global.css", inlineRem: false });
