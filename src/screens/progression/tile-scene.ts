// The Progression tile's own picture, The Long Road (docs/design-system.md, Card art): its file, its pixels and the region a tile shows.
// Pure, so a test holds it to the file; tile-picture.ts requires the file.
import type { Region } from "../../ui/art/crop";

export const TILE_SCENE = { file: "assets/images/progression/long-road.webp", width: 1600, height: 1063 } as const;

/** What a tile shows: the company above the middle, clear of the words at a poster's foot, and close enough to read in a list row's thumb. */
export const TILE_REGION: Region = { x: 0.17, y: 0.12, w: 0.62, h: 0.88 };
/** Where the company is in the picture, from the lead traveller's hood to the last one's boots: a test keeps it inside every tile's crop. */
export const COMPANY: Region = { x: 0.37, y: 0.31, w: 0.21, h: 0.34 };
