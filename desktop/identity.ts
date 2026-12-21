// What names the desktop app to the system and to the page. Every value here is permanent once a release ships (.claude/rules/release-standards.md, Tags and releases says
// why: the saves live under the origin and the profile folder). APP_ID is the installer's and the OS's name for the app (an update installs over the last one by it).
// desktop/identity.test.ts pins them.
export const APP_SCHEME = "app";
export const APP_HOST = "middle-earth-player";
/** The page's origin, without a trailing slash. */
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
/** The page the window opens: the export is served from the origin's root, so its absolute `/assets/...` paths resolve. */
export const APP_URL = `${APP_ORIGIN}/`;
export const APP_NAME = "Middle-Earth Player";
/** The folder under the OS's application-data folder that holds the profile (Electron's `userData`). */
export const USER_DATA_DIR = "Middle-Earth Player";
export const APP_ID = "com.middleearth.player";

/** The smallest window: the smallest landscape size the phone's compact class gives the table (docs/architecture.md, Desktop, Window). */
export const MIN_WIDTH = 844;
export const MIN_HEIGHT = 390;

/** The name of the object the preload puts on `window`; src/ui/web/desktop-api.ts reads it for the page. */
export const DESKTOP_API = "middleEarthDesktop";
/** The channels between the preload and the main process: the screen-reader flag, and the window's full screen (read, set, and told when it changes). */
export const CHANNEL_GET = "desktop:accessibility-support";
export const CHANNEL_CHANGED = "desktop:accessibility-support-changed";
export const CHANNEL_FULL_SCREEN_GET = "desktop:full-screen";
export const CHANNEL_FULL_SCREEN_SET = "desktop:full-screen-set";
export const CHANNEL_FULL_SCREEN_CHANGED = "desktop:full-screen-changed";
/** The channel of the handheld this computer is (desktop/handheld.ts). */
export const CHANNEL_HANDHELD = "desktop:handheld";
/** The channels of the fan-made pictures (desktop/fan-made.ts): the files held, one picture's download, its removal and the free space. */
export const CHANNEL_FAN_MADE_HELD = "desktop:fan-made-held";
export const CHANNEL_FAN_MADE_FETCH = "desktop:fan-made-fetch";
export const CHANNEL_FAN_MADE_REMOVE = "desktop:fan-made-remove";
export const CHANNEL_FAN_MADE_FREE = "desktop:fan-made-free";
// The official pictures' four calls in a build that downloads them (desktop/preload.ts, `pictures`).
export const CHANNEL_PICTURES_HELD = "desktop:pictures-held";
export const CHANNEL_PICTURES_FETCH = "desktop:pictures-fetch";
export const CHANNEL_PICTURES_REMOVE = "desktop:pictures-remove";
export const CHANNEL_PICTURES_FREE = "desktop:pictures-free";
export const CHANNEL_LANGUAGE_HELD = "desktop:language-pictures-held";
export const CHANNEL_LANGUAGE_FETCH = "desktop:language-pictures-fetch";
export const CHANNEL_LANGUAGE_REMOVE = "desktop:language-pictures-remove";
export const CHANNEL_LANGUAGE_FREE = "desktop:language-pictures-free";
// The Spanish and German pictures' four calls (desktop/preload.ts, `sitePictures`): each names the language.
export const CHANNEL_SITE_HELD = "desktop:site-pictures-held";
export const CHANNEL_SITE_FETCH = "desktop:site-pictures-fetch";
export const CHANNEL_SITE_REMOVE = "desktop:site-pictures-remove";
export const CHANNEL_SITE_FREE = "desktop:site-pictures-free";
/** The channels of the desktop's own update (desktop/updates.ts): the state, a check, the player's apply, and the state pushed to the page when it changes. */
export const CHANNEL_UPDATE_STATE = "desktop:update-state";
export const CHANNEL_UPDATE_CHECK = "desktop:update-check";
export const CHANNEL_UPDATE_APPLY = "desktop:update-apply";
export const CHANNEL_UPDATE_CHANGED = "desktop:update-changed";
