// The desktop app's side of the fan-made downloads (docs/architecture.md, Fan-made pictures on the phone and the desktop): the preload's `fanMade` object, whose main-process half downloads, checks and keeps the
// pictures in the profile's folder (desktop/fan-made.ts). A picture is read at `app://middle-earth-player/fan-made/<sha256>`, an address of the page's own origin, so the page asks the site for nothing. Served in place of
// backend.ts on the web platform only, and there it is a backend only inside the desktop shell: the web app and the browser dev build have no `fanMade` and get none.
import { desktopApi } from "../../../ui/web/desktop-api";
import { webAppBuild } from "../../nav/webapp";
import { FAN_MADE_PATH, isSha256 } from "./files";
import type { Failure } from "./keep";
import type { Backend } from "./run";

type Shell = {
  held(): Promise<Record<string, number>>;
  fetch(sha256: string): Promise<string | null>;
  remove(sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

const FAILURES: readonly string[] = ["offline", "missing", "damaged", "no-room", "failed"];

function shellOf(): Shell | null {
  const found = desktopApi()?.["fanMade"];
  if (typeof found !== "object" || found === null) return null;
  const shell = found as Partial<Shell>;
  return typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as Shell) : null;
}

/** What the shell answered to a download, as a failure: an answer it does not know is a plain failure. */
export function failureOfAnswer(answer: unknown): Failure | null {
  if (answer === null) return null;
  return typeof answer === "string" && FAILURES.includes(answer) ? (answer as Failure) : "failed";
}

function backendOf(shell: Shell): Backend {
  return {
    held: async () => new Map(Object.entries(await shell.held()).filter(([sha256, size]) => isSha256(sha256) && typeof size === "number")),
    fetch: async (sha256) => {
      try {
        return failureOfAnswer(await shell.fetch(sha256));
      } catch {
        return "failed";
      }
    },
    remove: (sha256) => shell.remove(sha256),
    uri: (sha256) => `${globalThis.location.origin}${FAN_MADE_PATH}${sha256}`,
    free: async () => {
      try {
        const free = await shell.free();
        return typeof free === "number" ? free : null;
      } catch {
        return null;
      }
    },
  };
}

const shell = webAppBuild() ? null : shellOf();

export const fanBackend: Backend | null = shell ? backendOf(shell) : null;
