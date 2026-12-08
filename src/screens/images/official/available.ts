// Whether this build downloads its official pictures itself (docs/architecture.md, Official pictures on the phone and the desktop): the phone and the desktop app, when the pack listed a picture and the
// platform gave a file system. The web app has its own queue (images/web) and is never this; a build with no listed picture (every checkout until a release's pack runs) bundles every picture, as before.
import { webAppBuild } from "../../nav/webapp";
import { officialBackend } from "./backend";
import { OFFICIAL_FILES } from "./list";

const KEYS = new Set(OFFICIAL_FILES.map((file) => file.key));

/** Whether the build downloads a picture under this key (`<code>`, `<code>.B`, `<code>.scene`), which its scan map then does not hold. */
export const officialKey = (key: string): boolean => KEYS.has(key);

export const officialDownloads = (): boolean => !webAppBuild() && OFFICIAL_FILES.length > 0 && officialBackend !== null;
