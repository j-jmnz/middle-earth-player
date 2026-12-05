// The web's Settings page extras (page-extras.ts): the fit row on every web client, the Keyboard section on a computer only.
import { describe, expect, it } from "vitest";

import { pageExtra } from "./page-extras.ts";

describe("pageExtra", () => {
  it("ends Look with the fit row on a computer and on a touch browser", () => {
    expect(pageExtra("look", true)).toBe("fit");
    expect(pageExtra("look", false)).toBe("fit");
  });

  it("ends Playing with the Keyboard section on a computer only", () => {
    expect(pageExtra("playing", true)).toBe("keyboard");
    expect(pageExtra("playing", false)).toBeNull();
  });

  it("adds nothing to another category", () => {
    for (const id of ["sound", "saves", "about"]) for (const computer of [true, false]) expect(pageExtra(id, computer)).toBeNull();
  });
});
