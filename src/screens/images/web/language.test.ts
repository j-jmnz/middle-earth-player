// The web app's language bridge (language.ts): a page that subscribes before the queue binds (a direct open of Storage) is told when it binds and hears each later change.
import { afterEach, describe, expect, it, vi } from "vitest";

import { bindLanguages, languageHeldBytes, subscribeLanguages } from "./language";

afterEach(() => bindLanguages(null));

describe("subscribing before the queue binds", () => {
  it("tells the listener once on bind and forwards each later change", () => {
    const listener = vi.fn();
    const off = subscribeLanguages(listener);
    let held = 0;
    let change: () => void = () => undefined;
    expect(languageHeldBytes()).toBe(0);
    bindLanguages({ bytes: () => held, subscribe: (each) => ((change = each), () => undefined), remove: () => Promise.resolve() });
    expect(listener).toHaveBeenCalledTimes(1);
    held = 700;
    change();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(languageHeldBytes()).toBe(700);
    off();
    change();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stops forwarding the earlier queue when another binds", () => {
    const listener = vi.fn();
    subscribeLanguages(listener);
    const stop = vi.fn();
    bindLanguages({ bytes: () => 1, subscribe: () => stop, remove: () => Promise.resolve() });
    bindLanguages(null);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
