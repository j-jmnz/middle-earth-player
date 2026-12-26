// Whether this build downloads fan-made pictures itself (docs/architecture.md, Fan-made pictures on the phone and the desktop): the phone and the desktop app, when the pack listed a fan-made picture and the
// platform gave a file system. The web app has its own queue (images/web) and is never this; a build with no listed picture (every checkout until the pack runs) is exactly as before.
import { webAppBuild } from "../../nav/webapp";
import { fanBackend } from "./backend";
import { FAN_MADE_BUNDLED } from "./bundled";
import { FAN_MADE_FILES } from "./list";

export const fanMadeDownloads = (): boolean => !webAppBuild() && FAN_MADE_FILES.length > 0 && fanBackend !== null;

/** Whether this build holds the fan-made pictures itself: a full build (docs/releasing.md, Full builds), whose scan map names them, so nothing is downloaded and no Download is offered. */
export const fanMadeBundled = (): boolean => FAN_MADE_BUNDLED;
