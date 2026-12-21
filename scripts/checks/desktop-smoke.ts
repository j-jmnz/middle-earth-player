// `pnpm desktop smoke`: the desktop app launched through Playwright's `_electron` and checked end to end (docs/architecture.md, Desktop). It exports the web build with the
// e2e seed (EXPO_PUBLIC_E2E_SEED=1, so the fixture route writes saves) and EXPO_PUBLIC_DESKTOP=1 into desktop/build/web-e2e, bundles the shell, and opens the app on a fresh
// profile. Each check prints ok, FAIL with its message, warned, or skipped; the run fails if any failed. The booklet check only warns (on GitHub
// Actions as a run annotation): it timed out on runners where the same build rendered elsewhere, and booklets are an extra, so it does not hold a release
// (user instruction, 2026-12-11). The checks:
//   - the page is cross-origin isolated (expo-sqlite's synchronous calls need SharedArrayBuffer), and the preload exposes only the accessibility flag, the window's full screen and the four picture folders (fan-made, official in a build that downloads them, the Italian pictures, and the Spanish and German pictures);
//   - /e2e/duo seeds a save and /table/save-e2e-duo draws the table on a canvas (a pixel read of a screenshot, not the reader table);
//   - a card picture loads from the bundle, and a booklet page renders (skipped when the export carries no pictures or no booklets: the release job packs them; the picture is also skipped for a build that downloads its official pictures);
//   - a Blob download (the Settings backup) is offered through a save dialog with its name;
//   - the page puts the window in full screen (Settings, Appearance), and hears the window leave it by the shell's own means (F11, the menu);
//   - a fan-made picture planted in the profile's folder is read at app://.../fan-made/<sha256> (or removed as stale when the build's list names pictures), and a part file is gone (desktop/fan-made.ts); the same for an official picture at app://.../pictures/<sha256>;
//   - no request left app:// but a packed release build's update check (every request the window made is counted), no CSP violation or page error came up, and then a navigation away and a request to another host are refused;
//   - after closing and opening the app again on the same profile, the campaign list still shows the seeded save.
// Flags (scripts/desktop/smoke-args.ts): --skip-build reuses the last export and bundle; --app <path> launches a packed app (an installer's unpacked app or an AppImage)
// instead of the checkout's, which has no seeded export, so the seeded checks are skipped; with --require-bundle the picture and booklet checks run instead of being skipped
// for want of local packs, and --expect-version <x.y.z> fails unless the app reports it (the release job's launch check). On Linux without a display the script runs itself under xvfb-run.
// The app is opened by scripts/desktop/launch.ts. A packed app's version is read from its app.asar (scripts/desktop/asar.ts), and the save-dialog check, which needs the main
// process, runs on the checkout's shell only.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Page } from "playwright";
import sharp from "sharp";

import { APP_ORIGIN, DESKTOP_API } from "../../desktop/identity.ts";
import { LATEST_RELEASE_URL } from "../../desktop/policy.ts";
import { duration, runScript, type Log } from "../log.ts";
import { packedVersion } from "../desktop/asar.ts";
import { openChecked, openPacked, type Opened } from "../desktop/launch.ts";
import { fanMadeCheck, listNamesOfficial, listNamesPictures, OFFICIAL, plantFanMade } from "../desktop/smoke-fan-made.ts";
import { parseSmokeArgs } from "../desktop/smoke-args.ts";
import { bundleShell, desktopVersion, exportDesktopWeb, packAssets, ROOT, WEB_E2E_DIR } from "../desktop/shell.ts";

const FIXTURE = "duo";
const SAVE = `save-e2e-${FIXTURE}`;
const TIMEOUT = 90_000;

type Session = Opened & { requests: string[]; csp: string[]; errors: string[]; canvasKitLines: string[] };
type Options = { packed: string | null; userData: string };


async function launch(log: Log, { packed, userData }: Options): Promise<Session> {
  const opened = packed ? await openPacked(packed, userData) : await openChecked(userData);
  const session: Session = { ...opened, requests: [], csp: [], errors: [], canvasKitLines: [] };
  const { page } = session;
  session.context.on("request", (request) => session.requests.push(request.url()));
  page.on("console", (message) => {
    const text = message.text();
    log.debug(`console.${message.type()} ${text.slice(0, 300)}`);
    if (/canvaskit/i.test(text)) session.canvasKitLines.push(text.slice(0, 300));
    if (/content security policy/i.test(text)) session.csp.push(text.slice(0, 300));
  });
  page.on("pageerror", (error) => session.errors.push(error.message.slice(0, 300)));
  await page.waitForLoadState("domcontentloaded");
  return session;
}

// The distinct colours in an image's pixels, each channel kept to its top 4 bits: a blank canvas has one, a drawn table dozens.
async function colours(png: Buffer): Promise<number> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const seen = new Set<number>();
  for (let at = 0; at + 2 < data.length; at += info.channels * 7) seen.add(((data[at] ?? 0) >> 4) << 8 | ((data[at + 1] ?? 0) >> 4) << 4 | ((data[at + 2] ?? 0) >> 4));
  return seen.size;
}

async function goto(page: Page, route: string, ready: string): Promise<void> {
  await page.goto(`${APP_ORIGIN}${route}`);
  await page.waitForSelector(`[data-testid="${ready}"]`, { timeout: TIMEOUT });
}

type Result = { name: string; verdict: "ok" | "FAIL" | "warned" | "skipped"; detail?: string };

async function check(results: Result[], log: Log, name: string, run: () => Promise<string | void>, blocking = true): Promise<boolean> {
  try {
    const detail = await run();
    results.push({ name, verdict: "ok", ...(detail ? { detail } : {}) });
    log.info(`ok       ${name}${detail ? ` (${detail})` : ""}`);
    return true;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, verdict: blocking ? "FAIL" : "warned", detail });
    if (blocking) log.error(`FAIL     ${name}: ${detail}`);
    else {
      log.warn(`warned   ${name}: ${detail}`);
      if (process.env["GITHUB_ACTIONS"] === "true") process.stdout.write(`::warning title=Desktop smoke: ${name}::${detail.replace(/\r?\n/g, " ")}\n`);
    }
    return false;
  }
}

function skip(results: Result[], log: Log, name: string, why: string): void {
  results.push({ name, verdict: "skipped", detail: why });
  log.info(`skipped  ${name}: ${why}`);
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const scansPacked = () => existsSync(path.join(ROOT, "assets", "scans", ".packed.json"));
// Whether the export this run checks downloads its official pictures: the checkout's list names some, or, on a release leg (`releaseLeg`: --require-bundle, whose checkout has the packed web export and
// no list), the export's own code holds the row of the card the picture check opens (its site name, `01001.<md5>.jpg`) and the export holds no such file. An export with neither the picture nor
// its row downloads nothing, and the picture check fails it.
const ROW_NAME = /["'`]01001\.[0-9a-f]{32}\.(?:jpg|png)["'`]/;
const scripts = (folder: string): string[] =>
  existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? scripts(path.join(folder, entry.name)) : entry.name.endsWith(".js") ? [path.join(folder, entry.name)] : [])) : [];
const downloadsPictures = (releaseLeg: boolean): boolean => {
  if (listNamesOfficial()) return true;
  if (!releaseLeg) return false;
  const web = path.join(ROOT, "desktop", "build", "web");
  const scans = path.join(web, "assets", "assets", "scans");
  if (existsSync(scans) && readdirSync(scans).some((name) => name.startsWith("01001."))) return false;
  return scripts(path.join(web, "_expo")).some((file) => ROW_NAME.test(readFileSync(file, "utf8")));
};
const bookletsPacked = () => existsSync(path.join(ROOT, "assets", "booklets", "learn-to-play.pdf"));

async function isolation(session: Session): Promise<string> {
  const { page } = session;
  assert(await page.evaluate(() => crossOriginIsolated), "crossOriginIsolated is false: expo-sqlite's synchronous calls would not work");
  assert(await page.evaluate(() => isSecureContext), "the page is not a secure context (crypto.subtle and OPFS need one)");
  const api = await page.evaluate((name) => Object.keys((window as unknown as Record<string, object>)[name] ?? {}).sort(), DESKTOP_API);
  assert(api.join() === "accessibilitySupportEnabled,fanMade,fullScreen,handheld,languagePictures,onAccessibilitySupportChanged,onFullScreenChanged,pictures,setFullScreen,sitePictures,updates", `the preload exposes ${api.join() || "nothing"}`);
  // The bundle defines a `process` of its own (process.env), so the sign of Node is its version and `require`.
  const node = await page.evaluate(() => [typeof require, typeof module, String((globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node)].join());
  assert(node === "undefined,undefined,undefined", `Node is visible to the page (${node})`);
  // The update is off while no public key is built into the shell (desktop/update-key.ts): the state says so and a check makes no request (desktop/updates.ts).
  const update = await page.evaluate(async (name) => {
    const updates = (window as unknown as Record<string, { updates: { state: () => Promise<unknown>; check: () => Promise<unknown> } }>)[name]?.updates;
    return { state: await updates?.state(), check: await updates?.check() };
  }, DESKTOP_API);
  const off = (value: unknown): boolean => (value as { enabled?: boolean; phase?: string } | null)?.enabled === false && (value as { phase?: string }).phase === "idle";
  assert(off(update.state) && off(update.check), `the update is not off with no key: ${JSON.stringify(update)}`);
  return `${APP_ORIGIN}, preload: ${api.length} members, update off with no key`;
}

/** What the page shows, for a failure message: its path, its canvases, whether the machine gives a WebGL 2 context (the canvas table needs one), whether CanvasKit loaded, the desktop screen-reader flag alone (the Show the table as a list setting also gives the list), what CanvasKit logged and the start of its text. */
async function pageState(session: Session): Promise<string> {
  const state = await session.page.evaluate(() => {
    const canvases = [...document.querySelectorAll("canvas")].map((canvas) => `${canvas.clientWidth}x${canvas.clientHeight}`);
    const webgl2 = document.createElement("canvas").getContext("webgl2") !== null;
    const ids = [...document.querySelectorAll("[data-testid]")].map((node) => node.getAttribute("data-testid")).slice(0, 25);
    const desktop = (globalThis as Record<string, unknown>)["middleEarthDesktop"] as { accessibilitySupportEnabled?: () => boolean } | undefined;
    const reader = desktop?.accessibilitySupportEnabled?.() === true;
    const kit = (globalThis as { CanvasKit?: unknown }).CanvasKit !== undefined;
    const text = (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 300);
    return `path ${location.pathname}; canvases [${canvases.join(", ")}]; WebGL 2 ${webgl2 ? "available" : "NOT available"}; CanvasKit ${kit ? "loaded" : "NOT loaded"}; desktop screen reader flag ${reader ? "ON" : "off"} (the Show the table as a list setting is not shown); test ids [${ids.join(", ")}]; text "${text}"`;
  });
  const last = session.requests.slice(-8).map((url) => url.replace(APP_ORIGIN, "").slice(0, 70));
  const wasm = session.requests.filter((url) => url.endsWith("/canvaskit.wasm")).length;
  return `${state}; canvaskit.wasm requests ${wasm}; ${session.requests.length} requests, the last ${last.length}: [${last.join(", ")}]; CanvasKit console [${session.canvasKitLines.join(" | ")}]`;
}

async function table(session: Session): Promise<string> {
  const { page } = session;
  await goto(page, `/table/${SAVE}`, "table");
  // The canvas is the largest one on the table; give CanvasKit and the first frames time to draw.
  const drawn = await page
    .waitForFunction(() => [...document.querySelectorAll("canvas")].some((canvas) => canvas.clientWidth >= 400 && canvas.clientHeight >= 200), null, { timeout: TIMEOUT })
    .then(() => true, () => false);
  // No canvas in time: say what the page holds, since a timeout alone does not tell a table that opened as the reader table (no WebGL on the machine) from one that did not open.
  if (!drawn) throw new Error(`no table canvas after ${TIMEOUT / 1000} s: ${await pageState(session)}`);
  await page.waitForTimeout(4000);
  const box = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll("canvas")].map((canvas) => canvas.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height);
    const largest = canvases[0];
    return largest ? { x: largest.x, y: largest.y, width: largest.width, height: largest.height } : null;
  });
  assert(box !== null, "the table has no canvas: it is the reader table, so CanvasKit did not load");
  const clip = { x: Math.max(0, box.x), y: Math.max(0, box.y), width: Math.max(1, Math.min(box.width, 1200)), height: Math.max(1, Math.min(box.height, 800)) };
  const distinct = await colours(await page.screenshot({ clip }));
  assert(distinct >= 12, `the table's canvas is blank (${distinct} colours)`);
  return `${Math.round(box.width)}x${Math.round(box.height)} canvas, ${distinct} colours`;
}

async function picture(session: Session): Promise<string> {
  const { page } = session;
  await goto(page, "/card/01001", "card-text");
  await page.waitForFunction(() => [...document.images].some((image) => image.src.startsWith("app://") && image.src.includes("/assets/scans/") && image.complete && image.naturalWidth > 0), null, { timeout: 30_000 });
  return "a scan loaded from app://";
}

// The words on the screen, on one line, so a check that timed out says where the app stopped (still installing, an error, another route).
async function shownText(page: Page): Promise<string> {
  const text = await page.evaluate(() => document.body.innerText).catch(() => "");
  const line = text.replace(/\s+/g, " ").trim();
  return line === "" ? "nothing" : `"${line.slice(0, 300)}" at ${page.url()}`;
}

async function booklet(session: Session): Promise<string> {
  const { page } = session;
  await page.goto(`${APP_ORIGIN}/booklet/learn-to-play`);
  try {
    await page.waitForSelector('[data-testid="booklet-page"]', { state: "attached", timeout: TIMEOUT });
    await page.waitForFunction(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="booklet-page"]');
      return canvas !== null && canvas.width > 100 && canvas.style.width !== "";
    }, null, { timeout: TIMEOUT });
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message.split("\n")[0] : String(error)}; the screen showed: ${await shownText(page)}`);
  }
  await page.waitForTimeout(1500);
  const distinct = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="booklet-page"]');
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return 0;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const seen = new Set<number>();
    for (let at = 0; at < data.length; at += 28) seen.add(((data[at] ?? 0) >> 4 << 8) | ((data[at + 1] ?? 0) >> 4 << 4) | ((data[at + 2] ?? 0) >> 4));
    return seen.size;
  });
  assert(distinct >= 3, `the booklet's page canvas is blank (${distinct} colours)`);
  return `page canvas with ${distinct} colours`;
}

async function refusals(session: Session): Promise<string> {
  const { page } = session;
  const outside = await page.evaluate(() => fetch("https://example.com/").then(() => "reached", () => "blocked"));
  assert(outside === "blocked", "a request to https://example.com was not blocked");
  await page.evaluate(() => {
    location.assign("https://example.com/");
  });
  await page.waitForTimeout(800);
  assert(page.url().startsWith(`${APP_ORIGIN}/`), `the window navigated to ${page.url()}`);
  return "a fetch and a navigation to another site were refused";
}

// Settings, Appearance's Full screen switch through the preload: the page's request reaches the window, and a change the page did not ask for (F11, the View menu) reaches the page.
async function fullScreen(session: Session): Promise<string> {
  const { app, page } = session;
  if (app === null) throw new Error("no main process to ask");
  const windowOn = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isFullScreen() ?? false);
  const pageOn = () => page.evaluate((name) => (window as unknown as Record<string, { fullScreen: () => boolean }>)[name]?.fullScreen() ?? false, DESKTOP_API);
  assert(!(await windowOn()) && !(await pageOn()), "the window opened in full screen");
  await page.evaluate((name) => (window as unknown as Record<string, { setFullScreen: (on: boolean) => void }>)[name]?.setFullScreen(true), DESKTOP_API);
  await page.waitForFunction((name) => (window as unknown as Record<string, { fullScreen: () => boolean }>)[name]?.fullScreen() === true, DESKTOP_API, { timeout: 10_000 });
  assert(await windowOn(), "the page heard full screen, but the window is not in it");
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setFullScreen(false));
  await page.waitForFunction((name) => (window as unknown as Record<string, { fullScreen: () => boolean }>)[name]?.fullScreen() === false, DESKTOP_API, { timeout: 10_000 });
  return "on from the page, off from the shell, and the page heard both";
}

// The Settings backup is a Blob download (`<a download>`): the shell must turn it into a save dialog offering the file's name, not save it unasked. The listener cancels the
// download once the shell's own handler has run, so no dialog stays open on the run's screen. The listener is in place before the link is clicked: the first evaluate
// returns once it is registered and parks the offer on the main process's global, and the second waits for it, so a download that fires at once is not missed.
async function download(session: Session): Promise<string> {
  const { app, page } = session;
  if (app === null) throw new Error("no main process to listen on");
  type Offer = { name: string; path: string };
  await app.evaluate(({ session: electronSession }) => {
    (globalThis as { smokeOffer?: Promise<Offer> }).smokeOffer = new Promise<Offer>((resolve) => {
      electronSession.defaultSession.once("will-download", (_event, item) => {
        const offer = { name: item.getFilename(), path: item.getSaveDialogOptions().defaultPath ?? "" };
        item.cancel();
        resolve(offer);
      });
    });
  });
  const offered = app.evaluate(() => (globalThis as { smokeOffer?: Promise<Offer> }).smokeOffer as Promise<Offer>);
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["backup"]));
    link.download = "middle-earth-player-test.backup";
    document.body.append(link);
    link.click();
    link.remove();
  });
  const { name, path: target } = await Promise.race([offered, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("a Blob download never reached the shell")), 15_000))]);
  assert(name === "middle-earth-player-test.backup", `the download is named ${name}`);
  assert(target.endsWith(name), `the save dialog does not offer the file's name (${target})`);
  return `a save dialog is offered for ${name}`;
}

async function listText(page: Page): Promise<string> {
  await goto(page, "/", "campaign-list");
  await page.waitForTimeout(1500);
  return (await page.locator('[data-testid="campaign-list"]').innerText()).replace(/\s+/g, " ").trim();
}

async function main(log: Log): Promise<void> {
  const { packed, skipBuild, requireBundle, expectVersion } = parseSmokeArgs(process.argv.slice(2));
  if (packed !== null && !existsSync(packed)) throw new Error(`--app ${packed} does not exist`);
  if (process.platform === "linux" && !process.env["DISPLAY"]) {
    log.info("no display: running under xvfb-run");
    const child = spawnSync("xvfb-run", ["-a", "-s", "-screen 0 1440x900x24", process.execPath, ...process.argv.slice(1)], { cwd: ROOT, stdio: "inherit" });
    if (child.error) throw new Error(`xvfb-run is needed without a display: ${child.error.message}`);
    process.exitCode = child.status ?? 1;
    return;
  }
  if (packed === null && !skipBuild) {
    packAssets(log, ["catalog", "canvaskit", "pdfjs"]);
    exportDesktopWeb(log, { out: WEB_E2E_DIR, env: { EXPO_PUBLIC_E2E_SEED: "1" } });
    await bundleShell(log, desktopVersion(undefined));
  } else if (packed === null && !existsSync(path.join(WEB_E2E_DIR, "index.html"))) {
    throw new Error("--skip-build needs an earlier run's export in desktop/build/web-e2e");
  }
  const userData = mkdtempSync(path.join(tmpdir(), "middle-earth-player-smoke-"));
  plantFanMade(userData);
  plantFanMade(userData, OFFICIAL);
  const results: Result[] = [];
  const started = performance.now();
  let session: Session | null = null;
  try {
    session = await launch(log, { packed, userData });
    const first = session;
    await check(results, log, "isolation and preload", () => isolation(first));
    if (expectVersion !== null) {
      if (packed === null) skip(results, log, "reports the tag's version", "the checkout's shell carries no stamped version");
      else if (packedVersion(packed) === null) skip(results, log, "reports the tag's version", "an AppImage's app.asar is inside it; the release tag carries its version");
      else {
        await check(results, log, "reports the tag's version", async () => {
          const version = packedVersion(packed);
          assert(version === expectVersion, `the app's package.json says ${version}, not ${expectVersion}`);
          return version ?? "";
        });
      }
    }
    let fresh = "";
    let seeded = "";
    if (packed === null) {
      fresh = await listText(first.page);
      const ok = await check(results, log, "seeds /e2e/duo", async () => {
        await goto(first.page, `/e2e/${FIXTURE}`, "campaign-path");
        seeded = await listText(first.page);
        assert(seeded !== fresh, "the campaign list did not change after the seed");
        return "the campaign list shows the seeded save";
      });
      if (ok) await check(results, log, "table canvas draws", () => table(first));
    } else {
      skip(results, log, "seed and table", "a packed app carries no seeded export");
    }
    // A build that downloads its official pictures bundles only the ones the site lacks, so the card's picture is not in it (docs/architecture.md, Official pictures on the phone and the desktop).
    if (downloadsPictures(requireBundle)) skip(results, log, "picture from the bundle", "this build downloads its official pictures");
    else if (requireBundle || scansPacked()) await check(results, log, "picture from the bundle", () => picture(first));
    else skip(results, log, "picture from the bundle", "no scans packed");
    if (requireBundle || bookletsPacked()) await check(results, log, "booklet page renders", () => booklet(first), false);
    else skip(results, log, "booklet page renders", "no booklets packed");
    await check(results, log, "fan-made pictures over app://", () => fanMadeCheck(first.page, userData, packed === null ? listNamesPictures() : null));
    await check(results, log, "official pictures over app://", () => fanMadeCheck(first.page, userData, packed === null ? listNamesOfficial() : null, OFFICIAL));
    // A packed release build (a stamped version) also makes the update check's one request (docs/architecture.md, Update check); nothing else may leave.
    await check(results, log, "no request left app://", async () => {
      const left = first.requests.filter((url) => !url.startsWith(`${APP_ORIGIN}/`) && !url.startsWith("data:") && !url.startsWith("blob:") && url !== LATEST_RELEASE_URL);
      assert(left.length === 0, `${left.length} requests left app://: ${left.slice(0, 3).join(", ")}`);
      assert(first.requests.length > 0, "no request was seen at all, so the count proves nothing");
      const checked = first.requests.filter((url) => url === LATEST_RELEASE_URL).length;
      return `${first.requests.length} requests, all app://${checked > 0 ? ` but the update check (${checked})` : ""}`;
    });
    await check(results, log, "no CSP violation, no page error", async () => {
      assert(first.csp.length === 0, `CSP: ${first.csp[0]}`);
      assert(first.errors.length === 0, `page error: ${first.errors[0]}`);
    });
    if (packed === null) await check(results, log, "a Blob download opens a save dialog", () => download(first));
    else skip(results, log, "a Blob download opens a save dialog", "the packed app has no main process to listen on; the checkout's run covers it");
    if (packed === null) await check(results, log, "full screen from the page", () => fullScreen(first));
    else skip(results, log, "full screen from the page", "the packed app has no main process to ask; the checkout's run covers it");
    await check(results, log, "refuses what is not the app", () => refusals(first));
    await first.close();
    session = null;
    if (packed === null) {
      const second = await launch(log, { packed, userData });
      session = second;
      await check(results, log, "relaunch finds the save", async () => {
        const again = await listText(second.page);
        assert(again === seeded, `the campaign list after a relaunch is "${again.slice(0, 80)}", not the seeded "${seeded.slice(0, 80)}"`);
        await goto(second.page, `/table/${SAVE}`, "table");
        return "the seeded campaign survived the restart";
      });
    }
  } finally {
    await session?.close().catch(() => undefined);
    // Windows may hold a profile file for a moment after the app is gone.
    try {
      rmSync(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
    } catch (error) {
      log.warn(`could not remove ${userData}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const failed = results.filter((result) => result.verdict === "FAIL");
  const passed = results.filter((result) => result.verdict === "ok").length;
  const warned = results.filter((result) => result.verdict === "warned").length;
  log.info(`${passed} of ${results.length} checks passed, ${warned > 0 ? `${warned} warned, ` : ""}${results.filter((result) => result.verdict === "skipped").length} skipped, in ${duration(performance.now() - started)}`);
  if (failed.length > 0) throw new Error(`${failed.length} desktop smoke check${failed.length === 1 ? "" : "s"} failed: ${failed.map((result) => result.name).join(", ")}`);
}

await runScript("desktop:smoke", main);
