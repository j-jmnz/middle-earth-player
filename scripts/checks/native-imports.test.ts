// A web stub (a file with no code, beside a `.native` file that holds the phone's code) is imported without its extension: Metro resolves `./x` to `x.native.ts` on the phone, but
// `./x.ts` to the empty stub (src/ui/words/plural-rules.ts, so Hermes would get no Intl.PluralRules). A shared file with real code that a native variant also imports by name is not held.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

const IMPORT = /(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']*?)\.(tsx?)["']/g;

// A file with nothing but comments and empty exports.
function isStub(source: string): boolean {
  return source.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "").replace(/export\s*\{\s*\};?/g, "").trim() === "";
}

test("no import of a web stub that has a .native variant names its extension", () => {
  const found: string[] = [];
  for (const file of tracked(["src", "scripts", "test"]).filter((name) => /\.tsx?$/.test(name))) {
    const source = readFileSync(path.join(ROOT, file), "utf8");
    for (const match of source.matchAll(IMPORT)) {
      const base = path.resolve(ROOT, path.dirname(file), match[1] ?? "");
      const shared = `${base}.${match[2]}`;
      if (!existsSync(`${base}.native.ts`) && !existsSync(`${base}.native.tsx`)) continue;
      if (existsSync(shared) && isStub(readFileSync(shared, "utf8"))) found.push(`${file}: ${match[1]}.${match[2]}`);
    }
  }
  expect(found, "import these without the extension so Metro picks the .native file on the phone").toEqual([]);
});
