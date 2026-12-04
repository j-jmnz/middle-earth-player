// A web variant of a phone file (metro.config.js serves `X.canvaskit.ts(x)` in its place on the web platform) exports exactly the names the phone's file does, so no importer finds a name missing
// on the web and a name the phone adds is added to the variant (docs/architecture.md, Screens). Read from the source, so no screen has to load.
import { readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

import { ROOT } from "./tracked.ts";

const PAIRS: readonly (readonly [phone: string, web: string])[] = [
  ["src/screens/settings/home.tsx", "src/screens/settings/home.canvaskit.tsx"],
  ["src/screens/kit/radio-tile.tsx", "src/screens/kit/radio-tile.canvaskit.tsx"],
  ["src/screens/art/art.tsx", "src/screens/art/art.canvaskit.tsx"],
  ["src/screens/images/store.ts", "src/screens/images/store.canvaskit.ts"],
  ["src/screens/images/picture.tsx", "src/screens/images/picture.canvaskit.tsx"],
  ["src/screens/images/queue.ts", "src/screens/images/queue.canvaskit.ts"],
  ["src/screens/images/scan-map.ts", "src/screens/images/scan-map.canvaskit.ts"],
  ["src/screens/deck/store.ts", "src/screens/deck/store.canvaskit.ts"],
  ["src/screens/campaign/hub-parts.tsx", "src/screens/campaign/hub-parts.canvaskit.tsx"],
  ["src/screens/briefing/parts.tsx", "src/screens/briefing/parts.canvaskit.tsx"],
  ["src/play/chrome/use-keep-awake.ts", "src/play/chrome/use-keep-awake.canvaskit.ts"],
  ["src/play/canvas/hand-scrub.ts", "src/play/canvas/web/hand-scrub.canvaskit.ts"],
  ["src/play/canvas/scrub-open.ts", "src/play/canvas/web/scrub-open.canvaskit.ts"],
];

function exportedNames(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(path.join(ROOT, file), "utf8"), ts.ScriptTarget.Latest, true);
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) for (const element of statement.exportClause.elements) names.add(element.name.text);
      continue;
    }
    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;
    if (!modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
    } else if ("name" in statement && statement.name && ts.isIdentifier(statement.name as ts.Node)) {
      names.add((statement.name as ts.Identifier).text);
    }
  }
  return [...names].sort();
}

describe("the web variants of phone files", () => {
  for (const [phone, web] of PAIRS) {
    it(`${web} exports what ${phone} does`, () => {
      expect(exportedNames(web)).toEqual(exportedNames(phone));
    });
  }
});
