import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ItalianFile } from "../../src/screens/images/language/files.ts";
import { RAW_DIR } from "./paths.ts";

// src/screens/images/language/it.ts, the Italian picture list the app reads (scripts/data/sources/italian.ts writes its raw rows). Offline; no file yet is an empty list.
export function readItalianRows(rawDir: string = RAW_DIR): ItalianFile[] {
  const file = path.join(rawDir, "italian", "files.json");
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { files: ItalianFile[] }).files : [];
}

export function renderItalianFiles(rows: readonly ItalianFile[]): string {
  const line = (row: ItalianFile) => `  { key: ${JSON.stringify(row.key)}, path: ${JSON.stringify(row.path)}, sha256: ${JSON.stringify(row.sha256)}, size: ${row.size}, width: ${row.width}, height: ${row.height} },`;
  return [
    `import type { ItalianFile } from "./files.ts";`,
    ``,
    `// Written by pnpm data build from data/raw/italian/files.json (scripts/data/italian-files.ts). Do not edit. Data only: the pictures are fetched when the player asks.`,
    `export const ITALIAN_FILES: readonly ItalianFile[] = [${rows.length > 0 ? `\n${rows.map(line).join("\n")}\n` : ""}];`,
    ``,
  ].join("\n");
}
