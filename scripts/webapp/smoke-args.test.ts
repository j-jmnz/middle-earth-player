import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseSmokeArgs } from "./smoke-args.ts";

describe("the web app smoke's flags", () => {
  it("serves the default folder when no flag is given", () => {
    expect(parseSmokeArgs([], "/export")).toEqual({ browser: "chromium", dir: path.resolve("/export"), url: null });
  });

  it("serves a folder named by --dir", () => {
    expect(parseSmokeArgs(["--dir", "/other"], "/export")).toEqual({ browser: "chromium", dir: path.resolve("/other"), url: null });
  });

  it("checks a deployed site's origin named by --url", () => {
    expect(parseSmokeArgs(["--url", "https://ringsplayer.app/anything"], "/export")).toEqual({ browser: "chromium", dir: null, url: "https://ringsplayer.app" });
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

  it("refuses both flags together and an insecure site", () => {
    expect(() => parseSmokeArgs(["--dir", "/a", "--url", "https://x.example"], "/export")).toThrow("cannot be given together");
    expect(() => parseSmokeArgs(["--url", "http://x.example"], "/export")).toThrow("not https");
  });
});
