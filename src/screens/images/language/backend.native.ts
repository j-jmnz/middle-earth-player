// The phone's side of the language downloads (docs/architecture.md, Language pictures on every platform): one folder for each language under the app's documents, `pictures-it`, `pictures-es` and `pictures-de`
// (fan-made/folder-backend.native.ts, kept out of the device backup). The only address asked is a listed picture's (files.ts, `addressOf`: the owner's bucket for Italian, the site for Spanish and German): a hash the
// list does not name is not fetched. Native code applies no CORS.
import { folderBackend } from "../fan-made/folder-backend.native";
import type { Backend } from "../fan-made/run";
import { absentOf, addressOf, LANGUAGE_CODES, pathsOf, type LanguageCode } from "./files";
import { LISTED } from "./source";

function backendOf(code: LanguageCode): Backend {
  const files = LISTED[code];
  const paths = pathsOf(files);
  const sizes = new Map(files.map((file) => [file.sha256, file.size]));
  return folderBackend({
    folder: `pictures-${code}`,
    urlOf: (sha256) => {
      const path = paths.get(sha256);
      return path === undefined ? null : addressOf(code, path);
    },
    sizeOf: (sha256) => sizes.get(sha256),
    absent: absentOf(code),
  });
}

export const languageBackends: Readonly<Partial<Record<LanguageCode, Backend>>> = Object.fromEntries(LANGUAGE_CODES.map((code) => [code, backendOf(code)]));
