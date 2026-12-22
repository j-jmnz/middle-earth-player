// The Progression tile's picture as an asset module. Apart from its facts (tile-scene.ts), since Node tests cannot require a picture.
import type { BundledPicture } from "../art/art";
import { TILE_REGION, TILE_SCENE } from "./tile-scene";

export const TILE_PICTURE: BundledPicture = {
  key: "progression.scene",
  source: require("../../../assets/images/progression/long-road.webp") as number,
  aspect: TILE_SCENE.width / TILE_SCENE.height,
  region: TILE_REGION,
};
