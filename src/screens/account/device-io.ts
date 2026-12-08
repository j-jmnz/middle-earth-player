// The real `AccountIo` of the web app and the desktop app (io.ts; the phone's is device-io.native.ts, which exports `deviceIo`). The two differ in how the browser comes back: the web app's
// tab leaves for the sign-in and the account server returns it to /settings/saves with the claim in the address; the desktop app's page stays, the system browser opens the sign-in and the
// player types the code the browser's page shows. The seams are small functions so a test passes fakes (open.test.ts).
import { APP_VERSION } from "../update/offer";
import { savedToStorage } from "../data/web/saved";
import { webAppBuild } from "../nav/webapp";
import type { AccountIo } from "./io";
import { openAfterSaving, openInSystemBrowser } from "./open";
import { openInThisTab, pageRandom, pageSha256, pendingFor, platformFetch } from "./real-io";
import { THIS_PLACE } from "../settings/web/where";
import { sessionStore } from "./session";
import { deviceTokenStore } from "./token-store";

// The web app's page leaves with the saves in storage; a restore starts again the way the file restore does (settings/web/backup-group.tsx).
function reloadPage(): void {
  void savedToStorage().then(() => globalThis.location.reload());
}

/** The web app's io, or the desktop's. */
export function makeDeviceIo(webApp: boolean): AccountIo {
  const returnKind = webApp ? "web" : "poll";
  return {
    fetch: platformFetch,
    tokens: deviceTokenStore,
    pending: pendingFor(returnKind),
    session: sessionStore,
    open: webApp ? openAfterSaving(savedToStorage, openInThisTab) : openInSystemBrowser((url) => void globalThis.open(url, "_blank", "noopener")),
    returnKind,
    random: pageRandom,
    sha256: pageSha256,
    now: () => Date.now(),
    client: webApp ? "web" : "desktop",
    appVersion: APP_VERSION,
    place: THIS_PLACE,
    reload: reloadPage,
  };
}

let held: AccountIo | null = null;

/** This client's io, made at the first use (the Saves page) so nothing is built for a player who never opens it. */
export function deviceIo(): AccountIo {
  held ??= makeDeviceIo(webAppBuild());
  return held;
}
