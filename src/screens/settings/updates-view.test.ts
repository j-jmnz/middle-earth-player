import { describe, expect, it } from "vitest";

import { START_INSTALL, type InstallState } from "../../ui/update/install";
import { updatesLine, type UpdatesInputs } from "./updates-view";
import { wordsNow } from "../../ui/words";

const DAY = 86_400_000;
const base: UpdatesInputs = { install: START_INSTALL, manual: "idle", offer: null, checks: true, checkedAt: null, now: 10 * DAY };
const inApp = (change: Partial<InstallState>): InstallState => ({ ...START_INSTALL, inApp: true, ...change });

describe("updatesLine", () => {
  it("says what the installer is doing before anything else", () => {
    expect(updatesLine({ ...base, install: inApp({ phase: "checking" }), offer: "2.0.0" })).toBe("Looking for an update…");
    expect(updatesLine({ ...base, install: inApp({ phase: "downloading" }) })).toBe("Downloading the update…");
    expect(updatesLine({ ...base, install: inApp({ phase: "ready" }) })).toBe("An update is ready to install.");
    expect(updatesLine({ ...base, install: inApp({ phase: "failed" }) })).toMatch(/did not answer/);
  });

  it("names a release that is later than this build", () => {
    expect(updatesLine({ ...base, offer: "2.0.0" })).toBe("Version 2.0.0 is available.");
  });

  it("says when the last answer came, from the installer's or the release check's", () => {
    expect(updatesLine({ ...base, install: inApp({ phase: "none", answeredAt: 10 * DAY - 1000 }) })).toBe("Up to date · checked today");
    expect(updatesLine({ ...base, checkedAt: 9 * DAY - 1000 })).toBe("Up to date · checked yesterday");
    expect(updatesLine({ ...base, checkedAt: 7 * DAY })).toBe("Up to date · checked 3 days ago");
  });

  it("says why a build that cannot update does not check, and where updates come from", () => {
    expect(updatesLine({ ...base, checks: false })).toBe(wordsNow().updUpdatesDev);
    expect(updatesLine({ ...base })).toBe("Updates come with a new install of the app.");
  });
});
