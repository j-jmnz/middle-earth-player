import { describe, expect, it } from "vitest";

import { fromDesktop } from "./installer.canvaskit";

const base = { enabled: true, phase: "idle", version: null, engine: null, protocol: null, checkedAt: null, progress: null } as const;

describe("the desktop's state in the installer's store", () => {
  it("turns a downloaded update into a ready one with the versions it brings", () => {
    expect(fromDesktop({ ...base, phase: "ready", version: "1.5.0", engine: 12, protocol: 1, checkedAt: 7, progress: 1 })).toMatchObject({ inApp: true, phase: "ready", update: { engine: 12, protocol: 1, ready: true }, version: "1.5.0", asked: true, answeredAt: 7, progress: null });
  });

  it("carries the download's share while it runs", () => {
    expect(fromDesktop({ ...base, phase: "downloading", engine: 12, protocol: 1, progress: 0.25 })).toMatchObject({ phase: "downloading", update: { ready: false }, progress: 0.25 });
  });

  it("says no update when there is none, and not in-app when no key is built in", () => {
    expect(fromDesktop({ ...base, phase: "none", checkedAt: 3 })).toMatchObject({ phase: "none", update: null, asked: true });
    expect(fromDesktop({ ...base, enabled: false })).toMatchObject({ inApp: false, asked: false });
  });
});
