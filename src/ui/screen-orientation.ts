// Which way a screen stands (docs/design-system.md, Tablets, Orientation): the root stack's `orientation` for each kind of route and the ways up an
// iOS Modal allows, from the Screen orientation setting and whether the screen is a tablet. The table is not here: it is always in landscape. Pure, so a test reads it.
import type { OrientationOption } from "./table-settings.ts";

export type RouteOrientation = "all" | "portrait" | "landscape";

/** Every route's but the table's and the reading ones': Auto keeps a phone in portrait and lets a tablet turn. */
export function screenOrientation(option: OrientationOption, tablet: boolean): RouteOrientation {
  if (option !== "auto") return option;
  return tablet ? "all" : "portrait";
}

/** The card, booklet, glossary and rule routes': any way up, so the table's landscape is not turned back to read one, but in landscape where the setting says so. */
export function readingOrientation(option: OrientationOption): RouteOrientation {
  return option === "landscape" ? "landscape" : "all";
}

const PORTRAIT = ["portrait"] as const;
const LANDSCAPE = ["landscape", "landscape-left", "landscape-right"] as const;
const ALL = ["portrait", "portrait-upside-down", ...LANDSCAPE] as const;

/** The ways up a sheet's Modal allows: the ones of the screen under it (an iOS Modal is in portrait only unless told). */
export function sheetOrientations(option: OrientationOption, tablet: boolean): readonly (typeof ALL)[number][] {
  const under = screenOrientation(option, tablet);
  if (under === "all") return ALL;
  return under === "landscape" ? LANDSCAPE : PORTRAIT;
}
