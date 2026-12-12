// The Electron main process: serves the web export over app://, opens the one window and enforces desktop/policy.ts. Everything that can be decided without Electron
// is in the pure modules beside it (serve, policy, bounds, identity). Dev mode (`pnpm desktop dev`, MIDDLE_EARTH_PLAYER_DEV=1, never in a packaged app) loads the Metro server instead.
import path from "node:path";

import { app, BrowserWindow, ipcMain, net, screen, session, shell, type IpcMainEvent, type IpcMainInvokeEvent } from "electron";

import { registerAppScheme, serveApp } from "./app-protocol.ts";
import { createFanMadeStore, languageAddress, LANGUAGE_ABSENT, officialAddress, type FetchLike } from "./fan-made.ts";
import { APP_NAME, APP_URL, CHANNEL_CHANGED, CHANNEL_FAN_MADE_FETCH, CHANNEL_FAN_MADE_FREE, CHANNEL_FAN_MADE_HELD, CHANNEL_FAN_MADE_REMOVE, CHANNEL_FULL_SCREEN_CHANGED, CHANNEL_FULL_SCREEN_GET, CHANNEL_FULL_SCREEN_SET, CHANNEL_GET, CHANNEL_LANGUAGE_FETCH, CHANNEL_LANGUAGE_FREE, CHANNEL_LANGUAGE_HELD, CHANNEL_LANGUAGE_REMOVE, CHANNEL_PICTURES_FETCH, CHANNEL_PICTURES_FREE, CHANNEL_PICTURES_HELD, CHANNEL_PICTURES_REMOVE, MIN_HEIGHT, MIN_WIDTH, USER_DATA_DIR } from "./identity.ts";
import { installMenu } from "./menu.ts";
import { allowExternal, allowNavigation, allowPermission, allowRequest, DEV_ORIGIN, isSha256 } from "./policy.ts";
import { loadWindowState, saveWindowState } from "./window-state.ts";

const dev = !app.isPackaged && process.env["MIDDLE_EARTH_PLAYER_DEV"] === "1";

// The name and the profile folder are fixed (desktop/identity.ts: OPFS holds the saves under them). A test passes --user-data-dir to use its own profile.
app.setName(APP_NAME);
if (!app.commandLine.hasSwitch("user-data-dir")) app.setPath("userData", path.join(app.getPath("appData"), USER_DATA_DIR));

registerAppScheme();

// The export sits beside the bundle in a checkout (desktop/build/web; the smoke test points MIDDLE_EARTH_PLAYER_WEB_ROOT at its seeded one), and in resources/web in an
// installed app (electron-builder's extraResources), which nothing overrides.
const webRoot = app.isPackaged ? path.join(process.resourcesPath, "web") : (process.env["MIDDLE_EARTH_PLAYER_WEB_ROOT"] ?? path.join(__dirname, "..", "web"));

let window: BrowserWindow | null = null;

// The fan-made pictures live in a folder of the profile; the page reads them over app:// and asks for a download through the preload. The request is made here, by Chromium's network stack (so the session's
// policy sees it too) and only for the address policy.ts permits.
const fanMade = createFanMadeStore(path.join(app.getPath("userData"), "fan-made"), (url, init) => net.fetch(url, init) as ReturnType<FetchLike>);
// The official pictures of a build that downloads them: the same store over a folder of its own, asked at a picture's file name on the site (fan-made.ts, `officialAddress`).
const official = createFanMadeStore(path.join(app.getPath("userData"), "pictures"), (url, init) => net.fetch(url, init) as ReturnType<FetchLike>, undefined, officialAddress);
// The Italian pictures: the same store over a folder of its own, asked at a path on the owner's bucket (fan-made.ts, `languageAddress`). The bucket answers 403 for a picture it lacks.
const language = createFanMadeStore(path.join(app.getPath("userData"), "pictures-it"), (url, init) => net.fetch(url, init) as ReturnType<FetchLike>, undefined, languageAddress, LANGUAGE_ABSENT);

function createWindow(): BrowserWindow {
  const userData = app.getPath("userData");
  const { maximized, ...place } = loadWindowState(userData, screen.getAllDisplays().map((display) => display.workArea));
  const created = new BrowserWindow({
    ...place,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    title: APP_NAME,
    show: false,
    backgroundColor: "#030405",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: dev,
      spellcheck: false,
      // The music starts with the app, before the player has clicked anything (docs/design-system-table.md, Sound). Electron allows it by default; it is
      // named here so a change of default cannot silence the menu loop. A browser holds it until a click (src/ui/sound/audio-player.canvaskit.ts).
      autoplayPolicy: "no-user-gesture-required",
    },
  });
  // Maximized when the window is first shown, so a Linux window manager that ignores a maximize before the window is mapped still applies it (desktop/bounds.ts says when).
  created.once("ready-to-show", () => {
    if (maximized) created.maximize();
    created.show();
  });
  created.on("close", () => {
    const bounds = created.getNormalBounds();
    saveWindowState(userData, { ...bounds, maximized: created.isMaximized() });
  });
  // Settings, Appearance draws the window's full screen as a switch (src/ui/web/full-screen.ts): F11 or the menu may change it too, so the page is told each time.
  created.on("enter-full-screen", () => created.webContents.send(CHANNEL_FULL_SCREEN_CHANGED, true));
  created.on("leave-full-screen", () => created.webContents.send(CHANNEL_FULL_SCREEN_CHANGED, false));
  created.on("closed", () => {
    if (window === created) window = null;
  });
  void created.loadURL(dev ? DEV_ORIGIN : APP_URL);
  return created;
}

// Every web contents the app ever makes follows the same rules: no navigation away from the app, no window of its own, links to the project's pages go to the system browser.
app.on("web-contents-created", (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (allowExternal(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  const refuse = (event: { preventDefault: () => void }, url: string) => {
    if (!allowNavigation(url, dev)) event.preventDefault();
  };
  contents.on("will-navigate", (event, url) => refuse(event, url));
  contents.on("will-redirect", (event, url) => refuse(event, url));
  contents.on("will-attach-webview", (event) => event.preventDefault());
});

function applySessionPolicy(): void {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest({ urls: ["<all_urls>"] }, (details, callback) => callback({ cancel: !allowRequest(details.url, dev) }));
  ses.setPermissionRequestHandler((_contents, permission, callback) => callback(allowPermission(permission)));
  ses.setPermissionCheckHandler((_contents, permission) => allowPermission(permission));
  ses.setDevicePermissionHandler(() => allowPermission());
  // The backup file (Settings) is a Blob download: the player picks where it goes, and the name the page gave is the one offered.
  ses.on("will-download", (_event, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath("documents"), item.getFilename()), filters: [{ name: "Backup", extensions: ["backup"] }, { name: "All files", extensions: ["*"] }] });
  });
}

// Every IPC channel answers the app's own page only.
function fromAppPage(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return allowNavigation(event.senderFrame?.url ?? "", dev);
}

function wireAccessibility(): void {
  ipcMain.on(CHANNEL_GET, (event) => {
    event.returnValue = fromAppPage(event) ? app.isAccessibilitySupportEnabled() : false;
  });
  app.on("accessibility-support-changed", (_event, enabled) => window?.webContents.send(CHANNEL_CHANGED, enabled));
}

// The window's full screen, read and set by Settings, Appearance: in full screen the menu bar is hidden on Linux and Windows, and a Steam Deck has no F11 key to leave it.
function wireFullScreen(): void {
  ipcMain.on(CHANNEL_FULL_SCREEN_GET, (event) => {
    event.returnValue = fromAppPage(event) && window !== null ? window.isFullScreen() : false;
  });
  ipcMain.on(CHANNEL_FULL_SCREEN_SET, (event, on: unknown) => {
    if (fromAppPage(event) && typeof on === "boolean") window?.setFullScreen(on);
  });
}

// The fan-made pictures: what is held, one picture's download, its removal and the free space. Each answers the app's own page and takes a hash only.
function wireFanMade(): void {
  ipcMain.handle(CHANNEL_FAN_MADE_HELD, (event) => (fromAppPage(event) ? fanMade.held() : {}));
  ipcMain.handle(CHANNEL_FAN_MADE_FETCH, (event, sha256: unknown) => (fromAppPage(event) && typeof sha256 === "string" && isSha256(sha256) ? fanMade.fetch(sha256) : "failed"));
  ipcMain.handle(CHANNEL_FAN_MADE_REMOVE, async (event, sha256: unknown) => {
    if (fromAppPage(event) && typeof sha256 === "string") await fanMade.remove(sha256);
  });
  ipcMain.handle(CHANNEL_FAN_MADE_FREE, (event) => (fromAppPage(event) ? fanMade.free() : null));
}

// The official pictures: the same four calls. A download takes the hash and the picture's file name on the site, which the store checks before it asks (fan-made.ts, `officialAddress`).
function wireOfficial(): void {
  ipcMain.handle(CHANNEL_PICTURES_HELD, (event) => (fromAppPage(event) ? official.held() : {}));
  ipcMain.handle(CHANNEL_PICTURES_FETCH, (event, sha256: unknown, name: unknown) => (fromAppPage(event) && typeof sha256 === "string" && isSha256(sha256) ? official.fetch(sha256, name) : "failed"));
  ipcMain.handle(CHANNEL_PICTURES_REMOVE, async (event, sha256: unknown) => {
    if (fromAppPage(event) && typeof sha256 === "string") await official.remove(sha256);
  });
  ipcMain.handle(CHANNEL_PICTURES_FREE, (event) => (fromAppPage(event) ? official.free() : null));
}

// The Italian pictures: the same four calls. A download takes the hash and the picture's path on the bucket, which the store checks before it asks (fan-made.ts, `languageAddress`).
function wireLanguage(): void {
  ipcMain.handle(CHANNEL_LANGUAGE_HELD, (event) => (fromAppPage(event) ? language.held() : {}));
  ipcMain.handle(CHANNEL_LANGUAGE_FETCH, (event, sha256: unknown, path: unknown) => (fromAppPage(event) && typeof sha256 === "string" && isSha256(sha256) ? language.fetch(sha256, path) : "failed"));
  ipcMain.handle(CHANNEL_LANGUAGE_REMOVE, async (event, sha256: unknown) => {
    if (fromAppPage(event) && typeof sha256 === "string") await language.remove(sha256);
  });
  ipcMain.handle(CHANNEL_LANGUAGE_FREE, (event) => (fromAppPage(event) ? language.free() : null));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  void app.whenReady().then(() => {
    if (!dev) serveApp(webRoot, fanMade, official, language);
    applySessionPolicy();
    wireAccessibility();
    wireFullScreen();
    wireFanMade();
    wireOfficial();
    wireLanguage();
    installMenu(process.platform, app.getVersion(), () => window);
    window = createWindow();
  });
}
