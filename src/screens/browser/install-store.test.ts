// The install prompt a Chromium browser hands the page is kept for the Install button, used once, and gone when the app is installed (install-store.ts).
import { describe, expect, it, vi } from "vitest";

import { captureInstallPrompt, installNow, installStore, type InstallPrompt } from "./install-store";

function fakeWindow() {
  const listeners = new Map<string, (event: Event) => void>();
  return { win: { addEventListener: (type: string, handler: (event: Event) => void) => void listeners.set(type, handler) } as Pick<Window, "addEventListener">, fire: (type: string, event: object = {}) => listeners.get(type)?.(event as Event) };
}

describe("captureInstallPrompt", () => {
  it("keeps the event, holds back the browser's own bar, and drops it when the app is installed", () => {
    const { win, fire } = fakeWindow();
    captureInstallPrompt(win);
    const preventDefault = vi.fn();
    const event = { preventDefault, prompt: vi.fn(async () => undefined), userChoice: Promise.resolve({ outcome: "accepted" as const }) };
    fire("beforeinstallprompt", event);
    expect(preventDefault).toHaveBeenCalled();
    expect(installStore.getState().prompt).toBe(event);
    fire("appinstalled");
    expect(installStore.getState().prompt).toBeNull();
  });
});

describe("installNow", () => {
  it("asks the browser once and lets go of the prompt", async () => {
    const prompt = vi.fn(async () => undefined);
    installStore.getState().setPrompt({ prompt, userChoice: Promise.resolve({ outcome: "dismissed" }) } as unknown as InstallPrompt);
    await installNow();
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(installStore.getState().prompt).toBeNull();
    await installNow();
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it("does not throw when the browser refuses to show it", async () => {
    installStore.getState().setPrompt({ prompt: () => Promise.reject(new Error("shown already")), userChoice: new Promise(() => undefined) } as unknown as InstallPrompt);
    await expect(installNow()).resolves.toBeUndefined();
  });
});
