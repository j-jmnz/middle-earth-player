// Whether this build downloads the Italian card pictures itself (docs/architecture.md, Fan-made pictures on the phone and the desktop; Web app): the phone, the desktop app and the web app, when the generated list has a row and the
// platform gave a place to keep them (a folder on the phone and the desktop, the large-file cache on the web). The web app downloads in the page, over its own cache backend (web-backend.ts); `languageDownloads` is the phone's and
// the desktop's only, which the Settings platform reads, since the web app lists Storage already.
import { webAppBuild } from "../../nav/webapp";
import { languageBackend } from "./backend";
import { ITALIAN_LISTED } from "./source";

export const languagePictures = (): boolean => ITALIAN_LISTED.length > 0 && languageBackend !== null;

export const languageDownloads = (): boolean => !webAppBuild() && languagePictures();
