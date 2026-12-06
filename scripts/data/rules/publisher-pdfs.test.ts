import { describe, expect, it } from "vitest";

import { publisherPdfs } from "./extract.ts";

describe("a fan-made publisher's rules documents", () => {
  it("are the PDFs of a record that has an origin, named for their file", () => {
    const sources = {
      rules: { files: [{ path: "pdf/mec109.pdf" }] },
      alep: { origin: "fan-made", files: [{ path: "pdf/alep-children-of-eorl.pdf" }, { path: "pictures/x.A.png" }, { path: "raw/alep/rules.json" }] },
    };
    expect(publisherPdfs(sources)).toEqual([{ doc: "alep-children-of-eorl", file: "alep-children-of-eorl.pdf", source: "alep" }]);
  });
});
