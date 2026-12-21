import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// No Pressable takes a style function (docs/design-system.md, Components): on the phone NativeWind replaces the function with an empty style, so the
// Pressable loses its layout there while the web build still draws it. The pressed look is drawn by a view inside (`{({ pressed }) => <View ... />}`).
const SRC = join(import.meta.dirname, "../../src");
const STYLE_FUNCTION = /\bstyle=\{\s*\(/;

describe("a style function on a Pressable", () => {
  it("is in no component", () => {
    const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".tsx"));
    expect(files.length).toBeGreaterThan(100);
    const found = files.filter((name) => STYLE_FUNCTION.test(readFileSync(join(SRC, name), "utf8"))).map((name) => relative(join(SRC, ".."), join(SRC, name)));
    expect(found).toEqual([]);
  });
});
