import { describe, expect, test } from "vitest";

import { pageErrorLine } from "./webapp-smoke-errors.ts";

describe("pageErrorLine", () => {
  test("names the check, the time, the page and its state", () => {
    const line = pageErrorLine({ message: "Context is stopped", stack: undefined, check: "a second page shows the other-tab screen", at: 12.34, path: "/settings/", closed: true });
    expect(line).toBe('page error: Context is stopped [check "a second page shows the other-tab screen", +12.3s, /settings/, page closed]');
  });

  test("adds the first lines of the stack, not the message again", () => {
    const stack = "InvalidStateError: Context is stopped\nloadHeld@http://x/a.js:1:2\nanonymous@http://x/a.js:3:4";
    const line = pageErrorLine({ message: "InvalidStateError: Context is stopped", stack, check: "", at: 0, path: "", closed: false });
    expect(line).toContain("[check \"\", +0.0s, no address, page open] stack: loadHeld@http://x/a.js:1:2 < anonymous@http://x/a.js:3:4");
  });
});
