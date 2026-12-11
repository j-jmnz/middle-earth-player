// The folder is a leaf: step 3 runs the same layout in a Cloudflare Worker, which may import nothing from src/, so no file here imports
// anything outside this folder, a package included.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const IMPORT = /(?:^|\n)\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)|(?:^|\n)\s*import\s+["']([^"']+)["']/g;

function specifiers(source: string): string[] {
  return [...source.matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

describe("the share folder", () => {
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));

  it("has files to check", () => {
    expect(files.length).toBeGreaterThan(8);
  });

  it("imports only its own files", () => {
    const bad: string[] = [];
    for (const f of files.filter((n) => n !== "leaf.test.ts")) {
      for (const spec of specifiers(readFileSync(join(dir, f), "utf8"))) {
        // A test file may also import the test runner.
        if (f.endsWith(".test.ts") && spec === "vitest") continue;
        const own = /^\.\/[^/]+\.ts$/.test(spec) && files.includes(spec.slice(2));
        if (!own) bad.push(`${f}: ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("sees an import that leaves the folder", () => {
    expect(specifiers('import type { A } from "../set.ts";\nimport x from "react";')).toEqual(["../set.ts", "react"]);
  });
});
