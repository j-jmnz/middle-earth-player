import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseSmokeArgs } from "./smoke-args.ts";

describe("the web app smoke's flags", () => {
  it("serves the default folder when no flag is given", () => {
    expect(parseSmokeArgs([], "/export")).toEqual({ browser: "chromium", dir: path.resolve("/export"), url: null, persistent: false, artifacts: null, diagnoseWorker: false });
  });

  it("serves a folder named by --dir", () => {
    expect(parseSmokeArgs(["--dir", "/other"], "/export")).toEqual({ browser: "chromium", dir: path.resolve("/other"), url: null, persistent: false, artifacts: null, diagnoseWorker: false });
  });

  it("checks a deployed site's origin named by --url", () => {
    expect(parseSmokeArgs(["--url", "https://ringsplayer.app/anything"], "/export")).toEqual({ browser: "chromium", dir: null, url: "https://ringsplayer.app", persistent: false, artifacts: null, diagnoseWorker: false });
    expect(parseSmokeArgs(["--url", "http://localhost:8787"], "/export").url).toBe("http://localhost:8787");
  });

  it("runs on Chromium unless --browser names WebKit", () => {
    expect(parseSmokeArgs(["--browser", "webkit"], "/export").browser).toBe("webkit");
    expect(parseSmokeArgs(["--browser", "webkit", "--url", "https://x.example"], "/export")).toMatchObject({ browser: "webkit", url: "https://x.example" });
    expect(() => parseSmokeArgs(["--browser", "firefox"], "/export")).toThrow('not "firefox"');
  });

  it("runs both engines at the same time with --browser all", () => {
    expect(parseSmokeArgs(["--browser", "all"], "/export").browser).toBe("all");
    expect(parseSmokeArgs(["--browser", "all", "--url", "https://x.example"], "/export")).toMatchObject({ browser: "all", url: "https://x.example" });
  });

  it("gives WebKit persistent profiles unless told not to, and Chromium only when told to", () => {
    expect(parseSmokeArgs(["--browser", "webkit"], "/export").persistent).toBe(true);
    expect(parseSmokeArgs(["--browser", "webkit", "--ephemeral"], "/export").persistent).toBe(false);
    expect(parseSmokeArgs([], "/export").persistent).toBe(false);
    expect(parseSmokeArgs(["--persistent"], "/export").persistent).toBe(true);
    expect(() => parseSmokeArgs(["--persistent", "--ephemeral"], "/export")).toThrow("cannot be given together");
  });

  it("serves the diagnostic worker only for a local export", () => {
    expect(parseSmokeArgs(["--diagnose-worker"], "/export").diagnoseWorker).toBe(true);
    expect(parseSmokeArgs([], "/export").diagnoseWorker).toBe(false);
    expect(() => parseSmokeArgs(["--diagnose-worker", "--url", "https://x.example"], "/export")).toThrow("needs a local export");
  });

  it("refuses both flags together and an insecure site", () => {
    expect(() => parseSmokeArgs(["--dir", "/a", "--url", "https://x.example"], "/export")).toThrow("cannot be given together");
    expect(() => parseSmokeArgs(["--url", "http://x.example"], "/export")).toThrow("not https");
  });

  it("saves what a failed check leaves only when --artifacts names a folder", () => {
    expect(parseSmokeArgs([], "/export").artifacts).toBeNull();
    expect(parseSmokeArgs(["--artifacts", "/out"], "/export").artifacts).toBe(path.resolve("/out"));
    expect(() => parseSmokeArgs(["--artifacts"], "/export")).toThrow("--artifacts needs a value");
  });
});
