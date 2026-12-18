import { describe, expect, it } from "vitest";

import { neededView } from "./needed-view";
import { wordsNow } from "../../ui/words";

const idle = { phase: "idle", progress: null } as const;

describe("neededView", () => {
  it("draws nothing for a current app or an update no table needs", () => {
    expect(neededView({ kind: "current" }, idle, false)).toBeNull();
    expect(neededView({ kind: "update-ready" }, idle, false)).toBeNull();
  });

  it("offers Update and join before the player taps, with no bar", () => {
    const view = neededView({ kind: "update-needed", ready: false }, idle, false);
    expect(view).toMatchObject({ kind: "update", title: wordsNow().updNeededTitle, note: null, bar: null, primary: { label: wordsNow().updNeededAction, disabled: false }, secondary: null });
  });

  it("shows the bar and holds the button while the update downloads, in the words of the platform", () => {
    const app = neededView({ kind: "update-needed", ready: false }, { phase: "downloading", progress: null }, false);
    expect(app).toMatchObject({ note: wordsNow().updNeededDownloading, bar: { fraction: null }, primary: { disabled: true } });
    const web = neededView({ kind: "update-needed", ready: false }, { phase: "downloading", progress: 0.4 }, true);
    expect(web).toMatchObject({ note: wordsNow().updNeededDownloadingWeb, bar: { fraction: 0.4 } });
  });

  it("shows a full bar when the update is ready", () => {
    expect(neededView({ kind: "update-needed", ready: true }, { phase: "ready", progress: null }, false)?.bar).toEqual({ fraction: 1 });
  });

  it("says a download failed and offers Try again", () => {
    const view = neededView({ kind: "update-needed", ready: false }, { phase: "failed", progress: null }, false);
    expect(view).toMatchObject({ note: wordsNow().updNeededFailed, primary: { label: wordsNow().updNeededRetry, disabled: false }, bar: null });
  });

  it("offers the release page and the table's link when the build cannot update itself", () => {
    const view = neededView({ kind: "update-needed-here-not-available" }, idle, false);
    expect(view).toMatchObject({ kind: "install", primary: { label: wordsNow().updInstallAction }, secondary: { label: wordsNow().updInstallCopy }, bar: null });
  });
});
