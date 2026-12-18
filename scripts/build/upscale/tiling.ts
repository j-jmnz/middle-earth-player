// The x4 upscale of one picture by a model that takes one fixed-size tile (docs/development.md, Fan-made pictures in a build). The Real-ESRGAN graph has a static 128 x 128 input, so a picture is cut into overlapping
// windows; each window's outer OVERLAP pixels (where a convolution sees the edge) are thrown away and only its centre is kept, so every output pixel comes from exactly one window. A window that reaches past the picture
// repeats the edge pixel. The run is deterministic for one session.

export const TILE = 128;
export const OVERLAP = 16;
export const SCALE = 4;
const STRIDE = TILE - 2 * OVERLAP;

/** The origin (input pixels, possibly negative) of each window that together cover a w x h picture by their centres. */
export function tileGrid(width: number, height: number): { x0: number; y0: number }[] {
  const tiles: { x0: number; y0: number }[] = [];
  for (let y0 = -OVERLAP; y0 < height - OVERLAP; y0 += STRIDE) for (let x0 = -OVERLAP; x0 < width - OVERLAP; x0 += STRIDE) tiles.push({ x0, y0 });
  return tiles;
}

/** What runs one window: planar RGB floats 0..1 of TILE x TILE in, planar RGB of (SCALE * TILE)^2 out. */
export type TileSession = { run(input: Float32Array): Promise<Float32Array> };

/** The window at (x0, y0) of an interleaved RGB picture as the model's planar input, edge pixels repeated. */
export function readWindow(rgb: Uint8Array, width: number, height: number, x0: number, y0: number): Float32Array {
  const input = new Float32Array(3 * TILE * TILE);
  for (let y = 0; y < TILE; y += 1) {
    const sy = Math.min(height - 1, Math.max(0, y0 + y));
    for (let x = 0; x < TILE; x += 1) {
      const sx = Math.min(width - 1, Math.max(0, x0 + x));
      for (let c = 0; c < 3; c += 1) input[c * TILE * TILE + y * TILE + x] = (rgb[(sy * width + sx) * 3 + c] ?? 0) / 255;
    }
  }
  return input;
}

/** Upscales an interleaved 8-bit RGB picture by SCALE; returns the interleaved RGB of (width * SCALE) x (height * SCALE). `onTile` reports progress. */
export async function upscaleRgb(rgb: Uint8Array, width: number, height: number, session: TileSession, onTile?: (done: number, total: number) => void): Promise<Uint8Array> {
  const outW = width * SCALE;
  const outH = height * SCALE;
  const out = new Uint8Array(outW * outH * 3);
  const tiles = tileGrid(width, height);
  const side = TILE * SCALE;
  let done = 0;
  for (const { x0, y0 } of tiles) {
    const result = await session.run(readWindow(rgb, width, height, x0, y0));
    for (let y = OVERLAP * SCALE; y < (TILE - OVERLAP) * SCALE; y += 1) {
      const dy = y0 * SCALE + y;
      if (dy < 0 || dy >= outH) continue;
      for (let x = OVERLAP * SCALE; x < (TILE - OVERLAP) * SCALE; x += 1) {
        const dx = x0 * SCALE + x;
        if (dx < 0 || dx >= outW) continue;
        for (let c = 0; c < 3; c += 1) out[(dy * outW + dx) * 3 + c] = Math.max(0, Math.min(255, Math.round((result[c * side * side + y * side + x] ?? 0) * 255)));
      }
    }
    done += 1;
    onTile?.(done, tiles.length);
  }
  return out;
}
