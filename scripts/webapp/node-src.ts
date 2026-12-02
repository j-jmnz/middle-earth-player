// Lets Node import the app's own modules as Metro and Vitest do: a relative import with no extension (`src/screens/data` writes them) finds its `.ts`, `.tsx` or `index.ts`, and a JSON module needs no
// `with { type: "json" }` (as scripts/game/json-imports.ts does, but a `require` of a JSON file, which Playwright makes, has no import attributes to read, so it is left alone). Loaded with `node --import` before the smoke (scripts/cli.ts, the webapp group), since the smoke makes its backup file with the app's own save
// writer (smoke-backup.ts). It changes nothing for an import that already resolves.
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CANDIDATES = [".ts", ".tsx", "/index.ts", "/index.tsx"] as const;

/** The file a relative import without an extension names, or null. */
export function withExtension(specifier: string, parentUrl: string | undefined): string | null {
  if (!parentUrl?.startsWith("file:") || !/^\.\.?\//.test(specifier)) return null;
  const base = path.resolve(path.dirname(fileURLToPath(parentUrl)), specifier);
  if (existsSync(base) && statSync(base).isFile()) return null;
  const found = CANDIDATES.map((suffix) => `${base}${suffix}`).find((file) => existsSync(file) && statSync(file).isFile());
  return found ? pathToFileURL(found).href : null;
}

registerHooks({
  load(url, context, nextLoad) {
    const attributes = context.importAttributes;
    if (url.endsWith(".json") && attributes && attributes.type !== "json") return nextLoad(url, { ...context, importAttributes: { ...attributes, type: "json" } });
    return nextLoad(url, context);
  },
  resolve(specifier, context, nextResolve) {
    const url = withExtension(specifier, context.parentURL);
    return url ? nextResolve(url, context) : nextResolve(specifier, context);
  },
});
