import { describe, expect, it } from "vitest";

import { publisherPdfs } from "./extract.ts";

describe("a fan-made publisher's rules documents", () => {
  it("are the PDFs of a record that has an origin, named for their file, and its errata page", () => {
    const sources = {
      rules: { files: [{ path: "pdf/mec109.pdf" }] },
      alep: { origin: "fan-made", files: [{ path: "pdf/alep-children-of-eorl.pdf" }, { path: "pictures/x.A.png" }, { path: "raw/alep/rules.json" }, { path: "raw/alep/errata-faq.html" }] },
    };
    expect(publisherPdfs(sources)).toEqual([
      { doc: "alep-children-of-eorl", file: "alep-children-of-eorl.pdf", source: "alep" },
      { doc: "alep-errata", file: "errata-faq.html", source: "alep", pinned: "raw/alep/errata-faq.html" },
    ]);
  });
});
