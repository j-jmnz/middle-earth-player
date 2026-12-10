// The web app smoke runs only in the release workflow, so a reworded sentence it looks for would first fail there. This test holds the words the smoke reads against the app's
// own (docs/releasing.md, Web app).
import { describe, expect, it } from "vitest";

import { ASK_SENTENCE } from "../../src/screens/images/web/words";
import { ASK_PHRASE } from "./webapp-smoke-kit.ts";

describe("the words the web app smoke looks for", () => {
  it("finds its phrase in the first launch's question about pictures", () => {
    expect(ASK_SENTENCE).toContain(ASK_PHRASE);
  });
});
