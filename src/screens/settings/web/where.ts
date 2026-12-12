// Where the saves are, as the Saves group says it (docs/architecture.md, Web app): "this computer" on the desktop and in the browser dev build and for the web app with a mouse, "this device" in the web app on a
// phone or a tablet, whose main pointer is a finger (ui/web/main-pointer.ts). Worked out once, as the pointer does not change under a page.
import { fingerIsMain } from "../../../ui/web/main-pointer";
import type { Words } from "../../../ui/words";

// The English words, for the account sections, which the Italian pass has not reached.
export const THIS_PLACE = fingerIsMain() ? "this device" : "this computer";

/** The place in the language of `w`. */
export const placeWords = (w: Words): string => (fingerIsMain() ? w.placeDevice : w.placeComputer);
