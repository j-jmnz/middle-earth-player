// The phone's side of the Italian downloads (docs/architecture.md, Language pictures on the phone and the desktop): the folder `pictures-it` under the app's documents (fan-made/folder-backend.native.ts, kept out of the
// device backup). The only address asked is a listed picture's on the owner's bucket (files.ts, `languageUrl`): a hash the list does not name is not fetched. Native code applies no CORS.
import { folderBackend } from "../fan-made/folder-backend.native";
import type { Backend } from "../fan-made/run";
import { ITALIAN_ABSENT, languageUrl, pathsOf } from "./files";
import { ITALIAN_FILES } from "./it";

const PATHS = pathsOf(ITALIAN_FILES);
const SIZES = new Map(ITALIAN_FILES.map((file) => [file.sha256, file.size]));

export const languageBackend: Backend = folderBackend({
  folder: "pictures-it",
  urlOf: (sha256) => {
    const path = PATHS.get(sha256);
    return path === undefined ? null : languageUrl(path);
  },
  sizeOf: (sha256) => SIZES.get(sha256),
  absent: ITALIAN_ABSENT,
});
