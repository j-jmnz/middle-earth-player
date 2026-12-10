import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "./tracked.ts";

// A one-line `run:` that opens with a quote is a quoted YAML scalar, so text after the closing quote does not parse
// and the runner refuses the whole workflow or action file (`run: "$DIR/script.sh" arg`). No CI job loads every file,
// so this reads them all.
function yamlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return yamlFiles(file);
    return /\.ya?ml$/.test(entry.name) ? [file] : [];
  });
}

/** The quoted one-line `run:` values of a file that hold text after their closing quote. */
export function brokenRunLines(text: string): string[] {
  return text.split("\n").filter((line) => {
    const value = /^\s*(?:- )?run:\s+(["'].*)$/.exec(line)?.[1]?.trimEnd();
    if (value === undefined) return false;
    const quote = value[0];
    const close = quote === "'" ? /^'(?:[^']|'')*'/ : /^"(?:[^"\\]|\\.)*"/;
    const quoted = close.exec(value)?.[0];
    return quoted === undefined || !/^\s*(#.*)?$/.test(value.slice(quoted.length));
  });
}

describe("workflow and action files", () => {
  it("finds text after a quoted run value", () => {
    expect(brokenRunLines('      run: "$GITHUB_WORKSPACE/x.sh" poppler-utils')).toHaveLength(1);
    expect(brokenRunLines('      run: "echo ok" # a comment\n      run: x.sh "$A" b\n      - run: \'echo it\'\'s\'')).toEqual([]);
  });

  it("have no quoted one-line run value with text after it", () => {
    for (const file of yamlFiles(path.join(ROOT, ".github"))) {
      expect(brokenRunLines(readFileSync(file, "utf8")), path.relative(ROOT, file)).toEqual([]);
    }
  });
});
