// The desktop app's side of the Italian downloads (docs/architecture.md, Language pictures on the phone and the desktop): the preload's `languagePictures` object, whose main-process half downloads, checks and keeps the
// pictures in the profile's `pictures-it` folder (desktop/fan-made.ts, `languageAddress`). A picture is read at `app://middle-earth-player/pictures-it/<sha256>`, an address of the page's own origin. The main process
// asks the bucket, so the page's CORS answer is not needed. Served in place of backend.ts on the web platform only, and there it is a backend only inside the desktop shell.
import { desktopApi } from "../../../ui/web/desktop-api";
import { webAppBuild } from "../../nav/webapp";
import { backendOver } from "../fan-made/backend.canvaskit";
import type { Backend } from "../fan-made/run";
import { isLanguagePath, LANGUAGE_PICTURES_PATH, pathsOf } from "./files";
import { ITALIAN_FILES } from "./it";

type Shell = {
  held(): Promise<Record<string, number>>;
  fetch(sha256: string, path: string): Promise<string | null>;
  remove(sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

function shellOf(): Shell | null {
  const found = desktopApi()?.["languagePictures"];
  if (typeof found !== "object" || found === null) return null;
  const shell = found as Partial<Shell>;
  return typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as Shell) : null;
}

const PATHS = pathsOf(ITALIAN_FILES);

// A hash the list does not name, or a path of another form, is never sent to the shell.
function backendOf(found: Shell): Backend {
  return backendOver(
    found,
    (sha256) => {
      const path = PATHS.get(sha256);
      return path !== undefined && isLanguagePath(path) ? found.fetch(sha256, path) : Promise.resolve("failed");
    },
    LANGUAGE_PICTURES_PATH,
  );
}

const shell = webAppBuild() ? null : shellOf();

export const languageBackend: Backend | null = shell ? backendOf(shell) : null;
