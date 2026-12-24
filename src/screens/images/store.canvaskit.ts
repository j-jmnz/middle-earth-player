// The image store's hooks on the web and the desktop (store.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by
// its own name). Everything is the phone's. In the web app's build `useCachedImage` also renders its component again when the card's picture becomes available or not (web/here.ts), and
// `useImageRevision` moves on when a picture the table drew as text can be drawn, so a picture that lands appears with no reload and one that cannot be fetched is a card of text.
import { webAppBuild } from "../nav/webapp";
import { useHere, useHereEpoch } from "./web/here-hooks";
import { useCachedImage as phoneUseCachedImage, useImageRevision as phoneUseImageRevision, type CachedImage } from "./store.ts";

export { cachedImage, imageSnapshotView, publishCachedImage, subscribeImageSnapshot, touchImages, useImageSnapshot, withdrawCachedImage } from "./store.ts";
export type { CachedImage } from "./store.ts";

function useCachedImageHere(code: string): CachedImage | null {
  useHere(code);
  return phoneUseCachedImage(code);
}

function useImageRevisionHere(active: boolean): number {
  return phoneUseImageRevision(active) + useHereEpoch(active);
}

export const useCachedImage: typeof phoneUseCachedImage = webAppBuild() ? useCachedImageHere : phoneUseCachedImage;
export const useImageRevision: typeof phoneUseImageRevision = webAppBuild() ? useImageRevisionHere : phoneUseImageRevision;
