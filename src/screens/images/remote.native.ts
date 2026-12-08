// The URL a screen or the download queue may fetch a card's picture from its source (docs/brief.md, Card images). A release build fetches none
// there: its pictures are bundled (scripts/build/pack-scans.ts) or come from the app's own site (images/official), and a card without one is drawn
// as its text (PRIVACY.md). A development build, which may run without `pnpm assets scans`, downloads the rest.
import { cardImageUrl } from "./policy";

export const REMOTE_PICTURES = __DEV__;

export function remotePictureUrl(imagesrc: string): string | null {
  return REMOTE_PICTURES ? cardImageUrl(imagesrc) : null;
}
