// Cards whose subject sits off the default focus of their printed layout (docs/plans/avatar-table-view.md, The crop). A focus is a point
// inside the layout's region as fractions of the region's width and height. Found by reading the contact sheets of `pnpm assets
// portraits`, never by face detection: the build stays offline and deterministic. Each entry names its reason.
import type { Region } from "./crop.ts";

export type PortraitOverride = {
  /** The point of the card's region the portrait centres on. */
  focus?: { x: number; y: number };
  /** A region of the card's own, for a card printed with a different layout from its type's. */
  region?: Region;
  reason: string;
};

export const PORTRAIT_OVERRIDES: Readonly<Record<string, PortraitOverride>> = {
};
