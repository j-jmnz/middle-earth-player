// A refused browser travels as a failure's message (refusal.ts) and comes out the same.
import { describe, expect, it } from "vitest";

import { refusalMessage, refusalOf } from "./refusal";

describe("refusalOf", () => {
  it("returns the verdict a message carries", () => {
    const inApp = { kind: "in-app", app: "Discord", system: "android" } as const;
    const cannot = { kind: "cannot-run", lacks: ["cross-origin isolation"], system: "ios" } as const;
    expect(refusalOf(refusalMessage(inApp))).toEqual(inApp);
    expect(refusalOf(refusalMessage(cannot))).toEqual(cannot);
  });

  it("is null for any other failure", () => {
    expect(refusalOf("The app is open in another tab")).toBeNull();
    expect(refusalOf("browser-refused:not json")).toBeNull();
    expect(refusalOf('browser-refused:{"kind":"run"}')).toBeNull();
  });
});
