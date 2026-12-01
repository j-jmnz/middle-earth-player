// The files of a web app export, by path relative to it with `/`, sorted. Shared by the build (build.ts) and the smoke (smoke.ts).
import { readdirSync, statSync } from "node:fs";
import path from "node:path";

import type { SiteFile } from "./site.ts";

export function filesIn(dir: string, root: string = dir, out: SiteFile[] = []): SiteFile[] {
  for (const name of readdirSync(dir).sort()) {
    const file = path.join(dir, name);
    const stat = statSync(file);
    if (stat.isDirectory()) filesIn(file, root, out);
    else out.push({ path: path.relative(root, file).split(path.sep).join("/"), size: stat.size });
  }
  return out;
}
