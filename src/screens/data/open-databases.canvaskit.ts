// The web's and the desktop's open (open-databases.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only). The desktop
// and the browser dev build open as the phone does (the phone file is asked for by another spelling than databases.tsx uses: scripts/checks/web-copies.test.ts). The web app's build first asks
// whether the browser can run the app and is not inside another app (src/ui/web/browser-check.ts): before anything is saved, a browser that cannot, or that is another app's, fails the open
// with the message of its screen (browser/refusal.ts). Then it keeps both databases in memory and copies user.db to storage (web/memory-databases.ts).
import { openDatabases as openOnDisk, type AppDatabases } from "../data/open-databases";
import { captureInstallPrompt, installStore } from "../browser/install-store";
import { refusalMessage } from "../browser/refusal";
import { browserVerdict, needsAndroidNotice, needsHomeScreenSteps } from "../../ui/web/browser-check";
import { webAppBuild } from "../nav/webapp";
import { openInMemory } from "./web/memory-databases";

export type { AppDatabases };

let opening: Promise<AppDatabases> | null = null;

async function openWebApp(): Promise<AppDatabases> {
  captureInstallPrompt(window);
  const verdict = await browserVerdict();
  if (verdict.kind !== "run") throw new Error(refusalMessage(verdict));
  installStore.getState().setSteps(needsHomeScreenSteps(verdict), verdict.kind === "run" && verdict.browser === "safari");
  installStore.getState().setAndroid(needsAndroidNotice(verdict), verdict.browser === "chrome");
  return openInMemory();
}

export function openDatabases(): Promise<AppDatabases> {
  opening ??= webAppBuild() ? openWebApp() : openOnDisk();
  return opening;
}
