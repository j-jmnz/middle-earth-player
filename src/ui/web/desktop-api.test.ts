// The page's name for the desktop shell's object (desktop-api.ts) is the preload's (desktop/identity.ts).
import { afterEach, describe, expect, it } from "vitest";

import { DESKTOP_API as SHELL_NAME } from "../../../desktop/identity.ts";
import { DESKTOP_API, desktopApi } from "./desktop-api.ts";

afterEach(() => {
  delete (globalThis as Record<string, unknown>)[SHELL_NAME];
});

describe("the desktop shell's object", () => {
  it("has the preload's name", () => {
    expect(DESKTOP_API).toBe(SHELL_NAME);
  });

  it("is null in a browser and the preload's object in the shell", () => {
    expect(desktopApi()).toBeNull();
    const api = { fullScreen: () => false };
    (globalThis as Record<string, unknown>)[SHELL_NAME] = api;
    expect(desktopApi()).toBe(api);
  });
});
