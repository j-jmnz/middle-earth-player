// The web backdrop's baked tiles (baked-tiles.ts): one bake for each texture and size, null until it is done, and the SVG itself when the page cannot bake.
import { describe, expect, it } from "vitest";

import { setHue, tileStore } from "./baked-tiles.ts";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the web backdrop's baked tiles", () => {
  it("bakes a tile once, gives null until it is done, and tells its listeners", async () => {
    const bakes: string[] = [];
    const store = tileStore(async (svg, width, height) => {
      bakes.push(`${svg} ${width}x${height}`);
      return "blob:tile";
    });
    let told = 0;
    const stop = store.subscribe(() => void (told += 1));
    expect(store.read("<svg/>", 900, 900)).toBeNull();
    expect(store.read("<svg/>", 900, 900)).toBeNull();
    await settle();
    expect(store.read("<svg/>", 900, 900)).toBe('url("blob:tile")');
    expect(bakes).toEqual(["<svg/> 900x900"]);
    expect(told).toBe(1);
    // Another size is another tile.
    expect(store.read("<svg/>", 450, 450)).toBeNull();
    stop();
    await settle();
    expect(bakes).toHaveLength(2);
    expect(told).toBe(1);
  });

  it("uses the SVG itself when the page cannot bake it", async () => {
    const store = tileStore(() => Promise.reject(new Error("tainted")));
    store.read("<svg a='1'/>", 10, 10);
    await settle();
    expect(store.read("<svg a='1'/>", 10, 10)).toBe(`url("data:image/svg+xml,${encodeURIComponent("<svg a='1'/>")}")`);
  });

  it("hands a fog's hue to the bake", async () => {
    const hues: unknown[] = [];
    const store = tileStore(async (_svg, _width, _height, hue) => {
      hues.push(hue);
      return "blob:tile";
    });
    store.read("<svg a='ember'/>", 10, 10, [150, 38, 22]);
    store.read("<svg a='grit'/>", 10, 10);
    await settle();
    expect(hues).toEqual([[150, 38, 22], undefined]);
  });

  it("writes the hue into every pixel and keeps each alpha, whatever colour the browser drew", () => {
    // The ember with red and blue changed over, as Firefox on Linux drew it, and a clear pixel.
    const pixels = new Uint8ClampedArray([22, 38, 150, 200, 0, 0, 0, 0]);
    setHue(pixels, [150, 38, 22]);
    expect([...pixels]).toEqual([150, 38, 22, 200, 150, 38, 22, 0]);
  });
});
