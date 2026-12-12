// Whether this build downloads the Italian card pictures itself (docs/architecture.md, Fan-made pictures on the phone and the desktop): the phone and the desktop app, when the generated list has a row and the
// platform gave a file system. The web app has its own queue (images/web) and is never this.
import { webAppBuild } from "../../nav/webapp";
import { languageBackend } from "./backend";
import { ITALIAN_FILES } from "./it";

export const languageDownloads = (): boolean => !webAppBuild() && ITALIAN_FILES.length > 0 && languageBackend !== null;
