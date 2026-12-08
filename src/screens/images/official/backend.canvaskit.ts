// The desktop app's side of the official downloads (docs/architecture.md, Official pictures on the phone and the desktop): the preload's `pictures` object, whose main-process half downloads, checks and keeps the
// pictures in the profile's folder (desktop/fan-made.ts, the same store as the fan-made pictures' with its own folder and address). A picture is read at `app://middle-earth-player/pictures/<sha256>`, an address
// of the page's own origin, so the page asks the site for nothing. Served in place of backend.ts on the web platform only, and there it is a backend only inside the desktop shell: the web app and the
// browser dev build have no `pictures` and get none.
import { desktopApi } from "../../../ui/web/desktop-api";
import { webAppBuild } from "../../nav/webapp";
import { backendOver } from "../fan-made/backend.canvaskit";
import type { Backend } from "../fan-made/run";
import { isPictureName, namesOf } from "./files";
import { OFFICIAL_FILES } from "./list";

/** Where the page reads a kept official picture, on its own origin (desktop/policy.ts, `PICTURES_PATH`, which policy.test.ts holds equal). */
export const PICTURES_PATH = "/pictures/";

type Shell = {
  held(): Promise<Record<string, number>>;
  fetch(sha256: string, name: string): Promise<string | null>;
  remove(sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

function shellOf(): Shell | null {
  const found = desktopApi()?.["pictures"];
  if (typeof found !== "object" || found === null) return null;
  const shell = found as Partial<Shell>;
  return typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as Shell) : null;
}

const NAMES = namesOf(OFFICIAL_FILES);

// A hash the list does not name, or a name of another form, is never sent to the shell.
function backendOf(found: Shell): Backend {
  return backendOver(
    found,
    (sha256) => {
      const name = NAMES.get(sha256);
      return name !== undefined && isPictureName(name) ? found.fetch(sha256, name) : Promise.resolve("failed");
    },
    PICTURES_PATH,
  );
}

const shell = webAppBuild() ? null : shellOf();

export const officialBackend: Backend | null = shell ? backendOf(shell) : null;
