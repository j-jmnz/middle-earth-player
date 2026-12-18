// Lingui builds the menu words (docs/architecture.md, Menu words): the catalogues are the `.po` files under src/ui/words/messages/<locale>/, one per area, with explicit ids,
// and `lingui compile` writes a TypeScript module beside each. A locale is a folder there, so a locale with no folder is not built; scripts/words/build.ts runs the compile.
import { readdirSync } from "node:fs";
import path from "node:path";

import { defineConfig } from "@lingui/cli";
import { formatter } from "@lingui/format-po";

const MESSAGES = path.join("src", "ui", "words", "messages");
const folders = readdirSync(MESSAGES, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const areas = readdirSync(path.join(MESSAGES, "en")).filter((name) => name.endsWith(".po")).map((name) => name.slice(0, -3));

export default defineConfig({
  sourceLocale: "en",
  locales: folders,
  catalogs: areas.map((area) => ({ path: `${MESSAGES}/{locale}/${area}`, include: [] })),
  compileNamespace: "ts",
  format: formatter({ lineNumbers: false }),
});
