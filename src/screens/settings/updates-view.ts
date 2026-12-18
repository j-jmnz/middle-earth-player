// What Settings, Updates says (docs/design-system.md, Updates for installed apps): the line under the version, from the installer's state, the release check's answer and the clock. Pure.
import type { InstallState } from "../../ui/update/install";
import type { ManualCheck } from "../../ui/update/offer";
import { checkedWhen, installLine } from "../update/words";
import { wordsNow, type Words } from "../../ui/words";

export type UpdatesInputs = {
  install: Pick<InstallState, "phase" | "inApp" | "answeredAt">;
  /** Where Check now's request to GitHub stands (the release check, src/screens/update/check.ts). */
  manual: ManualCheck;
  /** The release page's version on offer, if one is later than this build. */
  offer: string | null;
  /** Whether this build asks GitHub at all: a release build on a phone or the desktop. */
  checks: boolean;
  /** When GitHub last answered (ms), or null. */
  checkedAt: number | null;
  now: number;
};

/** The line under "Version 1.5.0". */
export function updatesLine(input: UpdatesInputs, w: Words = wordsNow()): string {
  const { install, manual, offer, checks, checkedAt, now } = input;
  // What the installer is doing, or has found, comes first: the player is waiting on it.
  if (install.inApp && (install.phase === "checking" || install.phase === "downloading" || install.phase === "ready" || install.phase === "failed")) return installLine(install, now, w);
  if (manual === "checking") return w.updAskingServer;
  if (offer !== null) return w.updVersionAvailable({ version: offer });
  if (manual === "failed" && !install.inApp) return w.updServerDidNotAnswer;
  const at = install.answeredAt ?? checkedAt;
  if (at !== null) return w.updUpToDate({ when: checkedWhen(at, now, w) });
  if (!checks && !install.inApp) return w.updUpdatesDev;
  return install.inApp ? installLine(install, now, w) : manual === "answered" ? w.updUpToDateToday : w.updUpdatesNoInstall;
}
