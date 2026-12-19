import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { leaveToTab } from "./to-tab.ts";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("leaveToTab", () => {
  it("goes back down to the tabs, never puts a second set on the stack", () => {
    const calls: string[] = [];
    leaveToTab({ dismissTo: (href) => calls.push(`dismissTo ${JSON.stringify(href)}`) }, "/scenarios");
    expect(calls).toEqual(['dismissTo "/scenarios"']);
  });

  // A replace with a tab's route stacks a second set of tabs, and the screens under it stay (issue #646).
  it("is how every screen leaves for a tab", () => {
    const root = join(__dirname, "..");
    const found = sources(root)
      .filter((file) => /router\.replace\(\s*"\/(scenarios|decks|cards|rules)"/.test(readFileSync(file, "utf8")))
      .map((file) => relative(root, file));
    expect(found).toEqual([]);
  });
});
