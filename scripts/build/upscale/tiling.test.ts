// The tiled x4 upscale (scripts/build/upscale/tiling.ts) over a fake session: the windows cover every output pixel once, the overlap is discarded and an edge window repeats the edge pixel. No model runs.
import { describe, expect, it } from "vitest";

import { OVERLAP, SCALE, TILE, readWindow, tileGrid, upscaleRgb, type TileSession } from "./tiling.ts";

/** A model that repeats each input pixel SCALE x SCALE times: a picture upscaled by it equals the same picture pixel-doubled, whatever the tiling. */
const repeating = (): TileSession & { calls: number } => {
  const session = {
    calls: 0,
    async run(input: Float32Array) {
      session.calls += 1;
      const side = TILE * SCALE;
      const out = new Float32Array(3 * side * side);
      for (let c = 0; c < 3; c += 1) for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) out[c * side * side + y * side + x] = input[c * TILE * TILE + Math.floor(y / SCALE) * TILE + Math.floor(x / SCALE)] ?? 0;
      return out;
    },
  };
  return session;
};

describe("the tile grid", () => {
  it.each([[336, 480], [480, 336], [1, 1], [96, 96], [97, 97], [128, 500]])("covers every pixel of %i x %i by the centre of exactly one window", (width, height) => {
    const seen = new Uint8Array(width * height);
    for (const { x0, y0 } of tileGrid(width, height)) {
      for (let y = y0 + OVERLAP; y < y0 + TILE - OVERLAP; y += 1) for (let x = x0 + OVERLAP; x < x0 + TILE - OVERLAP; x += 1) if (x >= 0 && y >= 0 && x < width && y < height) seen[y * width + x] += 1;
    }
    expect(seen.every((count) => count === 1)).toBe(true);
  });

  it("starts the first window OVERLAP pixels before the picture", () => {
    expect(tileGrid(300, 300)[0]).toEqual({ x0: -OVERLAP, y0: -OVERLAP });
  });
});

describe("reading a window", () => {
  it("repeats the edge pixel past the picture and scales to 0..1 in planes", () => {
    const rgb = Uint8Array.from([255, 0, 0, 0, 255, 0]);
    const window = readWindow(rgb, 2, 1, -1, 0);
    expect([window[0], window[TILE * TILE], window[1], window[TILE * TILE + 1], window[2], window[TILE * TILE + 2]]).toEqual([1, 0, 1, 0, 0, 1]);
    expect(window[TILE - 1]).toBe(0);
    expect(window[2 * TILE * TILE + TILE - 1]).toBe(0);
  });
});

describe("upscaling a picture", () => {
  it("equals the picture pixel-doubled when the window centres are joined, with no seam", async () => {
    const width = 200;
    const height = 150;
    const rgb = new Uint8Array(width * height * 3).map((_, index) => (index * 37) % 256);
    const session = repeating();
    const progress: number[] = [];
    const out = await upscaleRgb(rgb, width, height, session, (done) => progress.push(done));
    expect(out.length).toBe(width * SCALE * height * SCALE * 3);
    for (const [x, y] of [[0, 0], [199, 149], [95, 95], [96, 96], [97, 30], [150, 149]] as const) {
      for (const [dx, dy] of [[0, 0], [3, 3], [1, 2]] as const) for (let c = 0; c < 3; c += 1) expect(out[((y * SCALE + dy) * width * SCALE + x * SCALE + dx) * 3 + c]).toBe(rgb[(y * width + x) * 3 + c]);
    }
    expect(session.calls).toBe(tileGrid(width, height).length);
    expect(progress.at(-1)).toBe(session.calls);
  });
});
