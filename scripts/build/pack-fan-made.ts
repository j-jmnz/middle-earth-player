// The fan-made pictures a phone or desktop build can download (docs/architecture.md, Fan-made pictures on the phone and the desktop). No build bundles one (pack-origin.ts); the pack writes their rows (key, publisher,
// SHA-256, size and pixels) into src/screens/images/fan-made/list.ts, which the app reads to offer and verify a download. The rows come from the same plan the web app's list of files does
// (scripts/webapp/fan-made-pictures.ts). Pure in `listSource`, so pack-fan-made.test.ts runs it.
import { writeFileSync } from "node:fs";

import type { FanMadePicture } from "../webapp/fan-made-pictures.ts";

/** The source of list.ts for these pictures: one row a line, in the plan's order, with no `require` of any file. */
export function listSource(pictures: readonly Pick<FanMadePicture, "key" | "publisher" | "sha256" | "size" | "width" | "height">[]): string {
  const rows = pictures.map((picture) => `  { key: ${JSON.stringify(picture.key)}, publisher: ${JSON.stringify(picture.publisher)}, sha256: ${JSON.stringify(picture.sha256)}, size: ${picture.size}, width: ${picture.width}, height: ${picture.height} },`);
  const body = rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
  return `import type { FanMadeFile } from "./files";\n\n// Leave this array empty in git. scripts/build/pack-scans.ts replaces it on the release machine with the fan-made pictures a download can fetch (rows only: no build bundles a fan-made picture).\nexport const FAN_MADE_FILES: readonly FanMadeFile[] = [${body}];\n`;
}

export function writeFanMadeList(listPath: string, pictures: Parameters<typeof listSource>[0]): void {
  writeFileSync(listPath, listSource(pictures));
}
