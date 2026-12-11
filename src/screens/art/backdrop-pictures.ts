// The bundled pictures of Mordor's backdrops (docs/design-system.md, Backdrops), as asset modules for each shape. Required here, so Node tests, which
// cannot require a picture, import the scenes' pure parts without this file. The file names are `PICTURE_FILES` (backdrop-scenes.ts), which a test holds to
// these requires and to the files themselves.
import type { PictureName } from "./backdrop-scenes";

export const PICTURES: Readonly<Record<PictureName, { portrait: number; landscape: number }>> = {
  plain: {
    portrait: require("../../../assets/images/mordor/plain-portrait.webp") as number,
    landscape: require("../../../assets/images/mordor/plain-landscape.webp") as number,
  },
  ember: {
    portrait: require("../../../assets/images/mordor/ember-portrait.webp") as number,
    landscape: require("../../../assets/images/mordor/ember-landscape.webp") as number,
  },
  victory: {
    portrait: require("../../../assets/images/mordor/victory-portrait.webp") as number,
    landscape: require("../../../assets/images/mordor/victory-landscape.webp") as number,
  },
};

/** The table's picture (TABLE_PICTURE in backdrop-scenes.ts). */
export const TABLE_PICTURE_ASSET = require("../../../assets/images/mordor/table.webp") as number;
