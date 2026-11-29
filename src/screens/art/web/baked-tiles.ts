// The web backdrop's fog and grit tiles as pictures (src/screens/art/backdrop.tsx; docs/design-system.md, Backdrops). A texture is an SVG whose filter
// (feTurbulence) makes fractal noise. Used as a CSS background itself, the browser runs the filter again whenever it paints a part of a layer, and a fog
// layer is up to 2500 x 900 points. So each tile is drawn once into a canvas and kept as a PNG the backgrounds
// repeat, which costs a paint nothing. No browser in the store: `Bake` is the page (browserBake), so a test runs the rest.

/** A fog's one colour, as red, green and blue from 0 to 255. */
export type Hue = readonly [number, number, number];

/** Draws `svg` at `width` × `height` pixels, every pixel in `hue` when there is one, and gives the picture's address; rejects when the page cannot. */
export type Bake = (svg: string, width: number, height: number, hue?: Hue) => Promise<string>;

export type TileStore = {
  subscribe(listener: () => void): () => void;
  /** The tile as a CSS image, or null while it is made; the first read starts the bake. A tile the page cannot bake is the SVG itself. `hue` is a fog's colour (the grit has none). */
  read(svg: string, width: number, height: number, hue?: Hue): string | null;
};

const svgUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export function tileStore(bake: Bake): TileStore {
  // One entry for each texture at each size, for good: a scene has a few, a few hundred kilobytes each.
  const tiles = new Map<string, string | null>();
  const listeners = new Set<() => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    read(svg, width, height, hue) {
      const key = `${width}x${height} ${svg}`;
      const known = tiles.get(key);
      if (known !== undefined) return known;
      tiles.set(key, null);
      void bake(svg, width, height, hue)
        .catch(() => svgUrl(svg))
        .then((address) => {
          tiles.set(key, `url("${address}")`);
          for (const listener of [...listeners]) listener();
        });
      return null;
    },
  };
}

/**
 * Sets every pixel of `pixels` (red, green, blue, alpha, not premultiplied) to `hue` and keeps its alpha. A fog tile is one colour whose clouds are its alpha
 * (fogMatrix, src/ui/fog/fog.ts), so the colour is written here and not read from what the browser drew: Firefox on Linux with a graphics chip draws a filtered
 * SVG into a canvas with red and blue changed over, which made the ember's red fog blue (user report, 2026-11-28). The alpha is right there too.
 */
export function setHue(pixels: Uint8ClampedArray, hue: Hue): void {
  for (let at = 0; at < pixels.length; at += 4) {
    pixels[at] = hue[0];
    pixels[at + 1] = hue[1];
    pixels[at + 2] = hue[2];
  }
}

/** The page as a Bake: the SVG loaded as an image, drawn into a canvas of the tile's size, given its hue (setHue), and kept as a PNG blob. */
export function browserBake(doc: Document): Bake {
  return (svg, width, height, hue) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onerror = () => reject(new Error("the tile's SVG did not load"));
      image.onload = () => {
        try {
          const canvas = doc.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          // A canvas whose pixels are read is kept in memory, not on the graphics chip.
          const context = canvas.getContext("2d", { willReadFrequently: hue !== undefined });
          if (!context) throw new Error("no 2D canvas");
          context.drawImage(image, 0, 0, width, height);
          if (hue) {
            const pixels = context.getImageData(0, 0, width, height);
            setHue(pixels.data, hue);
            context.putImageData(pixels, 0, 0);
          }
          canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("no picture of the tile"))), "image/png");
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      };
      image.src = svgUrl(svg);
    });
}
