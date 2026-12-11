// The share sheet's draw cache (draw-cache.ts): one draw for each key while shown, every file removed when released, a failed draw asked for again, and a draw released while it runs removes its file when it lands.
import { describe, expect, it, vi } from "vitest";

import { createDrawCache } from "./draw-cache";
import type { PictureFile } from "./picture-file";

const file = (name: string) => {
  const remove = vi.fn();
  const held: PictureFile = { uri: `file:///${name}`, name, blob: null, remove: () => remove() };
  return Object.assign(held, { removed: remove });
};

describe("createDrawCache", () => {
  it("draws once for a key and again for another", async () => {
    const cache = createDrawCache();
    const make = vi.fn(async () => file("a.png"));
    const first = cache.get("a", make);
    expect(cache.get("a", make)).toBe(first);
    cache.get("b", make);
    expect(make).toHaveBeenCalledTimes(2);
  });

  it("removes every file and starts over after releaseAll", async () => {
    const cache = createDrawCache();
    const a = file("a.png");
    const b = file("b.png");
    await cache.get("a", async () => a);
    await cache.get("b", async () => b);
    cache.releaseAll();
    await Promise.resolve();
    expect(a.removed).toHaveBeenCalledOnce();
    expect(b.removed).toHaveBeenCalledOnce();
    const make = vi.fn(async () => file("c.png"));
    cache.get("a", make);
    expect(make).toHaveBeenCalledOnce();
  });

  it("removes the file of a draw released while it runs, once it lands, and only that file", async () => {
    const cache = createDrawCache();
    let land: (value: PictureFile) => void = () => undefined;
    const slow = file("old.png");
    cache.get("a", () => new Promise<PictureFile>((resolve) => (land = resolve)));
    cache.releaseAll();
    const fresh = file("new.png");
    await cache.get("a", async () => fresh);
    land(slow);
    await Promise.resolve();
    await Promise.resolve();
    expect(slow.removed).toHaveBeenCalledOnce();
    expect(fresh.removed).not.toHaveBeenCalled();
  });

  it("forgets a failed draw so it is asked again", async () => {
    const cache = createDrawCache();
    await cache.get("a", async () => Promise.reject(new Error("no"))).catch(() => undefined);
    cache.forget("a");
    const make = vi.fn(async () => file("a.png"));
    cache.get("a", make);
    expect(make).toHaveBeenCalledOnce();
  });
});
