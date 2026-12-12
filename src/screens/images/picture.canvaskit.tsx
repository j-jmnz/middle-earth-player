// The card pictures on the web and the desktop (picture.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by
// its own name). Every component is the phone's. `useCardPreview` is the phone's too: the lookup it reads (lookup.ts) also looks again, in the web app's build, when a picture becomes available or
// not (scan-map.canvaskit.ts, web/here.ts), so a picture that has just landed, or that went missing offline, is a new source. `CardThumb` reads through it.
// scripts/checks/variant-exports.test.ts holds the export lists.
import { CardThumbFrame, useCardPreview } from "./picture.tsx";

export { CardThumbFrame, CoverCardImage, InspectCardImage, RowCardImage, useCardPreview } from "./picture.tsx";

export function CardThumb({ code, imagesrc, width, height }: { code: string; imagesrc: string | null; width: number; height: number }) {
  return <CardThumbFrame code={code} source={useCardPreview(code, imagesrc)} width={width} height={height} />;
}
