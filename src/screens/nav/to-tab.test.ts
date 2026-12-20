import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

// A screen leaves for a tab with leaveToTab (to-tab.ts): a replace, push or navigate with a tab's route from a root-stack
// screen adds a second set of tabs, and the screens under it stay (issue #646).
const TO_TAB = /router\.(replace|push|navigate)\(\s*(\{\s*pathname:\s*)?"\/(scenarios|decks|cards|rules)?"/g;
// The calls that may: a fallback that replaces only when nothing is below, and an open action whose Back returns to its list.
const ALLOWED = new Map([
  ["routes/booklet/[id].tsx", 'router.replace("/"'],
  ["online/public/tables.tsx", 'router.push("/scenarios"'],
]);

describe("leaving for a tab", () => {
  it("goes through leaveToTab in every screen", () => {
    const root = join(__dirname, "..");
    const found = sources(root).flatMap((file) => {
      const at = relative(root, file);
      return [...readFileSync(file, "utf8").matchAll(TO_TAB)].filter((match) => ALLOWED.get(at) !== match[0]).map((match) => `${at}: ${match[0]}`);
    });
    expect(found).toEqual([]);
  });
});
