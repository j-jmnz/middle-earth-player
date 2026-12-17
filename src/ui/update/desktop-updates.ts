// The desktop shell's update calls as the page reads them (desktop/preload.ts, `updates`; desktop/updates.ts is the shell's side). Pure: the shape of the answer and its checks, so a
// test reads every rule and an older shell without the object reads as no updates. Web only (the shell exists nowhere else).
import { desktopApi } from "../web/desktop-api";

export type DesktopUpdatePhase = "idle" | "checking" | "downloading" | "ready" | "none" | "failed";

/** What the shell says about its update folder: where the update stands, the version and the engine and protocol it brings, and when the server last answered (ms). */
export type DesktopUpdateState = {
  enabled: boolean;
  phase: DesktopUpdatePhase;
  version: string | null;
  engine: number | null;
  protocol: number | null;
  checkedAt: number | null;
  /** The share of the download that is in, 0 to 1, or null. */
  progress: number | null;
};

export type DesktopUpdates = {
  state: () => Promise<unknown>;
  check: () => Promise<unknown>;
  apply: () => Promise<unknown>;
  onChanged: (listener: (state: unknown) => void) => () => void;
};

const PHASES: readonly string[] = ["idle", "checking", "downloading", "ready", "none", "failed"];
const whole = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);

/** The shell's answer read as a state; a malformed answer is null. */
export function parseDesktopUpdate(raw: unknown): DesktopUpdateState | null {
  if (raw == null || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (typeof value.phase !== "string" || !PHASES.includes(value.phase)) return null;
  return {
    enabled: value.enabled === true,
    phase: value.phase as DesktopUpdatePhase,
    version: typeof value.version === "string" ? value.version : null,
    engine: whole(value.engine),
    protocol: whole(value.protocol),
    checkedAt: whole(value.checkedAt),
    progress: typeof value.progress === "number" && value.progress >= 0 && value.progress <= 1 ? value.progress : null,
  };
}

/** The shell's update calls, or null in a browser and in a shell that lacks them. */
export function desktopUpdates(): DesktopUpdates | null {
  const api = desktopApi();
  const updates = api?.["updates"];
  if (updates == null || typeof updates !== "object") return null;
  const calls = updates as Partial<Record<keyof DesktopUpdates, unknown>>;
  return typeof calls.state === "function" && typeof calls.check === "function" && typeof calls.apply === "function" && typeof calls.onChanged === "function" ? (updates as DesktopUpdates) : null;
}
