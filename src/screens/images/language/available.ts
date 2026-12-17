// Which languages this build downloads pictures in (docs/architecture.md, Language pictures on every platform): the phone, the desktop app and the web app, for each language whose generated list has a row and for which
// the platform gave a place to keep them (a folder on the phone and the desktop, the large-file cache on the web). The web app downloads in the page, over its own cache backend (web-backend.ts); `languageDownloads` is
// the phone's and the desktop's only, which the Settings platform reads, since the web app lists Storage already. Spanish and German are in the list only in a release's build (`PACK_LANGUAGE=1`).
import { webAppBuild } from "../../nav/webapp";
import { languageBackends } from "./backend";
import { LANGUAGE_CODES, type LanguageCode } from "./files";
import { LISTED } from "./source";

/** The languages this build offers, in the Storage page's order. */
export const offeredLanguages = (): readonly LanguageCode[] => LANGUAGE_CODES.filter((code) => LISTED[code].length > 0 && languageBackends[code] !== undefined);

export const languagePictures = (): boolean => offeredLanguages().length > 0;

export const languageDownloads = (): boolean => !webAppBuild() && languagePictures();
