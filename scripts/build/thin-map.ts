// `pnpm assets thin` (docs/development.md, Official pictures in a build): puts the rows of the pictures the app downloads in the download list's place and the scan map of the pictures that stay bundled in
// the scan map's place, so the build that follows bundles only those and downloads the rest (scripts/build/pack-official.ts wrote both beside the packed pictures). The phone and desktop builds of a release
// run it after they take the packed assets; the web app's build does not, since the site serves every picture as a file of its own. With neither file (a plain pack) it changes nothing and says so.
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

import { isDirectRun, runScript } from "../log.ts";
import { THIN_LIST, THIN_MAP } from "./pack-official.ts";

/** Copies the rows over the download list and the thin map over the scan map; false, with nothing changed, unless the pack wrote both. */
export function useThinMap(root: string): boolean {
  const list = path.join(root, "assets/scans", THIN_LIST);
  const map = path.join(root, "assets/scans", THIN_MAP);
  if (!existsSync(list) || !existsSync(map)) return false;
  copyFileSync(list, path.join(root, "src/screens/images/official/list.ts"));
  copyFileSync(map, path.join(root, "src/screens/images/scan-map.ts"));
  return true;
}

if (isDirectRun(import.meta.url)) {
  void runScript("thin-map", (log) => {
    const used = useThinMap(path.resolve(import.meta.dirname, "..", ".."));
    log.notice(used ? "the scan map now names only the pictures that stay bundled; the app downloads the listed rest" : "the pack listed no picture for download, so every picture stays bundled");
  });
}
