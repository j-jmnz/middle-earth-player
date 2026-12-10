// The phone's side of the fan-made downloads (docs/architecture.md, Fan-made pictures on the phone and the desktop): the folder `fan-made` under the app's documents (folder-backend.native.ts), and the only
// address asked is the site's fan-made picture address (files.ts, `fanMadeUrl`).
import { fanMadeUrl } from "./files";
import { folderBackend } from "./folder-backend.native";
import type { Backend } from "./run";

export const fanBackend: Backend = folderBackend({ folder: "fan-made", urlOf: fanMadeUrl });
