// The card pictures on the web and the desktop (picture.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by
// its own name). Every component is the phone's but two. In the web app's build `useCardPreview` also looks again when the picture becomes available or not (web/here.ts): the hook keeps its
// source while its inputs are the same, and a picture that has just landed, or that went missing offline, is such a change. `CardThumb` reads through it. Both repeat the phone's lookup,
// so change them together. scripts/checks/variant-exports.test.ts holds the export lists.
import { useMemo } from "react";

import { webAppBuild } from "../nav/webapp";
import { shownCardImage } from "./policy";
import { CardThumbFrame, useCardPreview as phoneUseCardPreview } from "./picture.tsx";
import { remotePictureUrl } from "./remote";
import { scanAssets } from "./scan-map";
import { useCachedImage } from "./store";
import { useHere } from "./web/here-hooks";

export { CardThumbFrame, CoverCardImage, InspectCardImage, RowCardImage } from "./picture.tsx";

function useCardPreviewHere(code: string, imagesrc: string | null): { uri: string } | number | null {
  const cached = useCachedImage(code);
  const here = useHere(code);
  return useMemo(() => {
    const { source } = shownCardImage({ cached, imagesrc, bundled: here ? (scanAssets[code] ?? null) : null });
    if (source) return source;
    if (!imagesrc) return null;
    const remote = remotePictureUrl(imagesrc);
    return remote ? { uri: remote } : null;
  }, [code, imagesrc, cached, here]);
}

export const useCardPreview: typeof phoneUseCardPreview = webAppBuild() ? useCardPreviewHere : phoneUseCardPreview;

export function CardThumb({ code, imagesrc, width, height }: { code: string; imagesrc: string | null; width: number; height: number }) {
  return <CardThumbFrame code={code} source={useCardPreview(code, imagesrc)} width={width} height={height} />;
}
