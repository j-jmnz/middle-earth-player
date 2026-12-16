// Which routes show the sat-down notice in a band of their own (docs/design-system.md, Online play, The sat-down notice). Pure, so a test reads it.
import { isTableRoute } from "../../update/ribbon-place";

/** The routes whose table keeps the whole screen and shows the notice in its own band: the local and standalone tables and the online table. Every other route gets the band above the stack (frame.tsx). */
export const holdsOwnBand = (path: string): boolean => isTableRoute(path) || /^\/online\/table\/[^/]+$/.test(path);
