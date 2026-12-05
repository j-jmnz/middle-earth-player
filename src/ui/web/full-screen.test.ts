// The desktop window's full screen as the page reads it (full-screen.ts): from the preload's object when the shell is there, nothing without it.
import { afterEach, describe, expect, it } from "vitest";

import { DESKTOP_API } from "../../../desktop/identity.ts";
import { fullScreenOffered, isFullScreen, setFullScreen, subscribeFullScreen } from "./full-screen.ts";

// A stand-in for desktop/preload.ts: the window's state, the requests the page sent, and the listeners it holds.
function shell() {
  const listeners = new Set<(on: boolean) => void>();
  const window = { on: false, asked: [] as boolean[] };
  (globalThis as Record<string, unknown>)[DESKTOP_API] = {
    fullScreen: () => window.on,
    setFullScreen: (on: boolean) => window.asked.push(on),
    onFullScreenChanged: (listener: (on: boolean) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  // The window entering or leaving full screen, by any means.
  const change = (on: boolean) => {
    window.on = on;
    for (const listener of [...listeners]) listener(on);
  };
  return { window, listeners, change };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>)[DESKTOP_API];
});

describe("the desktop window's full screen", () => {
  it("reads the object the preload exposes", () => {
    expect(DESKTOP_API).toBe("middleEarthDesktop");
  });

  it("is not offered in a browser, and asks nothing", () => {
    expect(fullScreenOffered()).toBe(false);
    expect(isFullScreen()).toBe(false);
    expect(() => setFullScreen(true)).not.toThrow();
    expect(() => subscribeFullScreen(() => undefined)()).not.toThrow();
  });

  it("is not offered by a shell older than the full-screen members", () => {
    (globalThis as Record<string, unknown>)[DESKTOP_API] = { accessibilitySupportEnabled: () => false, onAccessibilitySupportChanged: () => () => undefined };
    expect(fullScreenOffered()).toBe(false);
  });

  it("reads the window's state, asks the shell to change it, and hears every change until stopped", () => {
    const { window, listeners, change } = shell();
    expect(fullScreenOffered()).toBe(true);
    let heard = 0;
    const stop = subscribeFullScreen(() => heard++);
    setFullScreen(true);
    expect(window.asked).toEqual([true]);
    change(true);
    expect([isFullScreen(), heard]).toEqual([true, 1]);
    // F11 or the menu leaves it: the switch hears that too.
    change(false);
    expect([isFullScreen(), heard]).toEqual([false, 2]);
    stop();
    expect(listeners.size).toBe(0);
  });
});
