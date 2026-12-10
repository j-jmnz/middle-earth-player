// The phone's side of the official downloads (docs/architecture.md, Official pictures on the phone and the desktop): the folder `pictures` under the app's documents (fan-made/folder-backend.native.ts), apart
// from the fan-made folder and from the development build's own `images`. The only address asked is a listed picture's on the site (files.ts, `officialUrl`): a hash the list does not name is not fetched.
import { folderBackend } from "../fan-made/folder-backend.native";
import type { Backend } from "../fan-made/run";
import { isPictureName, namesOf, officialUrl } from "./files";
import { OFFICIAL_FILES } from "./list";

const NAMES = namesOf(OFFICIAL_FILES);
const SIZES = new Map(OFFICIAL_FILES.map((file) => [file.sha256, file.size]));

export const officialBackend: Backend = folderBackend({
  folder: "pictures",
  urlOf: (sha256) => {
    const name = NAMES.get(sha256);
    return name !== undefined && isPictureName(name) ? officialUrl(name) : null;
  },
  sizeOf: (sha256) => SIZES.get(sha256),
});
