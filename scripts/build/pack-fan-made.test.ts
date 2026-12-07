// The fan-made list the pack writes (scripts/build/pack-fan-made.ts): rows only. A fan-made picture is in no bundle, so the list holds no `require`, no module id and no file path, and the committed list is empty.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { listSource } from "./pack-fan-made.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const LIST = path.join(ROOT, "src/screens/images/fan-made/list.ts");

const row = { key: "01234.B", publisher: "alep", sha256: "a".repeat(64), size: 123456, width: 750, height: 1050 };

describe("the fan-made list", () => {
  it("writes one row a line and nothing that bundles a file", () => {
    const source = listSource([row, { ...row, key: "01235", sha256: "b".repeat(64) }]);
    expect(source).toContain(`{ key: "01234.B", publisher: "alep", sha256: "${"a".repeat(64)}", size: 123456, width: 750, height: 1050 },`);
    expect(source.match(/ key: /g)).toHaveLength(2);
    for (const bundled of ["require(", "moduleId", "assets/", ".png", ".jpg"]) expect(source, bundled).not.toContain(bundled);
  });

  it("writes an empty list for no picture, which is the file committed", () => {
    expect(listSource([])).toContain("FAN_MADE_FILES: readonly FanMadeFile[] = [];");
    expect(readFileSync(LIST, "utf8")).toBe(listSource([]));
  });

  it("is never read by the scan map: no scan-map entry names a fan-made file", () => {
    const map = readFileSync(path.join(ROOT, "src/screens/images/scan-map.ts"), "utf8");
    expect(map).not.toContain("fan-made");
  });
});
