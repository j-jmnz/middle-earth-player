// `pnpm assets thin` (docs/development.md, Official pictures in a build): puts the scan map of the pictures that stay bundled in the scan map's place, so the build that follows bundles only them and
// downloads the rest (scripts/build/pack-official.ts wrote that map beside the packed pictures and the rows into src/screens/images/official/list.ts). The phone and desktop builds of a release run it
// after they take the packed assets; the web app's build does not, since the site serves every picture as a file of its own. With no such map (a plain pack) it changes nothing and says so.
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

import { isDirectRun, runScript } from "../log.ts";
import { THIN_MAP } from "./pack-official.ts";

/** Copies the thin map over the scan map; false, with nothing changed, when the pack wrote none. */
export function useThinMap(root: string): boolean {
  const thin = path.join(root, "assets/scans", THIN_MAP);
  if (!existsSync(thin)) return false;
  copyFileSync(thin, path.join(root, "src/screens/images/scan-map.ts"));
  return true;
}

if (isDirectRun(import.meta.url)) {
  void runScript("thin-map", (log) => {
    const used = useThinMap(path.resolve(import.meta.dirname, "..", ".."));
    log.notice(used ? "the scan map now names only the pictures that stay bundled; the rest download in the app" : "the pack listed no picture for download, so every picture stays bundled");
  });
}
