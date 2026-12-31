// Which way a screen stands (docs/design-system.md, Tablets, Orientation): the root stack's `orientation` for each kind of route and the ways up an
// iOS Modal allows, from the Screen orientation setting and whether the screen is a tablet. The table is not here: it is always in landscape. Pure, so a test reads it.
import type { OrientationOption } from "../table-settings.ts";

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

/**
 * The ways up a sheet's iOS Modal allows: any where the screens turn freely, else the way the window stands now (`landscape`). A sheet over the table
 * stays in landscape with it whatever the setting: a Modal in portrait there would turn the table out of its window.
 */
export function sheetOrientations(option: OrientationOption, tablet: boolean, landscape: boolean): readonly (typeof ALL)[number][] {
  if (screenOrientation(option, tablet) === "all") return ALL;
  return landscape ? LANDSCAPE : PORTRAIT;
}

/** Whether the app may choose which way its screens stand: Android 16 and later ignore an app's choice on a screen 600 points or wider, so the setting is not offered there. */
export function canHoldOrientation(os: string, version: number, tablet: boolean): boolean {
  return !(os === "android" && version >= 36 && tablet);
}

/**
 * Whether a screen that follows the setting is about to turn to portrait: a phone's app, a screen the app holds in portrait (and may hold: canHoldOrientation)
 * and a window still wider than tall, as when the table, which is held in landscape, opens it. Never on the web or the desktop.
 */
export function waitsForTurn(window: { os: string; version: number; option: OrientationOption; tablet: boolean; width: number; height: number }): boolean {
  const { os, version, option, tablet, width, height } = window;
  return os !== "web" && screenOrientation(option, tablet) === "portrait" && canHoldOrientation(os, version, tablet) && width > height;
}
