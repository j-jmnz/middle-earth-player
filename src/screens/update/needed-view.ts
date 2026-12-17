// What the "needs a newer version" sheet draws (docs/design-system.md, Updates for installed apps), decided from the update's state and the installer's phase. Pure, so a test reads each case.
import type { InstallState } from "../../ui/update/install";
import type { AppUpdateState } from "../../ui/update/state";
import { neededAction, neededBody, neededNote } from "./words";
import { wordsNow, type Words } from "../../ui/words";

export type NeededView = {
  kind: "update" | "install";
  title: string;
  body: string;
  /** The line under the body; for an update it says what is happening. */
  note: string | null;
  /** The bar under the body: shown while the update is asked for or downloads, and full when it is ready. Null before the player taps. */
  bar: { fraction: number | null } | null;
  primary: { label: string; testID: string; disabled: boolean };
  secondary: { label: string; testID: string } | null;
  later: { label: string; testID: string };
};

/** The sheet for a state, or null when the state asks nothing of the player (a current app, or an update that no table needs). */
export function neededView(state: AppUpdateState, install: Pick<InstallState, "phase" | "progress">, web: boolean, w: Words = wordsNow()): NeededView | null {
  const later = { label: w.updNeededLater, testID: "update-needed-later" };
  if (state.kind === "update-needed-here-not-available") {
    return {
      kind: "install",
      title: w.updInstallTitle,
      body: w.updInstallBody,
      note: w.updInstallNote,
      bar: null,
      primary: { label: w.updInstallAction, testID: "update-needed-release", disabled: false },
      secondary: { label: w.updInstallCopy, testID: "update-needed-copy" },
      later,
    };
  }
  if (state.kind !== "update-needed") return null;
  const working = install.phase === "checking" || install.phase === "downloading";
  const ready = state.ready || install.phase === "ready";
  return {
    kind: "update",
    title: w.updNeededTitle,
    body: neededBody(web, w),
    note: neededNote(ready && install.phase !== "failed" ? "ready" : install.phase, web, w),
    bar: working ? { fraction: install.progress } : ready ? { fraction: 1 } : null,
    primary: { label: neededAction(install.phase, w), testID: "update-needed-go", disabled: working },
    secondary: null,
    later,
  };
}
