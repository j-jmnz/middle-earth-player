import { describe, expect, test } from "vitest";

import { cancelledByLeaving, expectedPageError, isLoaderLog, pageErrorLine, wasLeaving, type ErrorRecord } from "./webapp-smoke-errors.ts";

const HOST = "127.0.0.1:44699";
const record = (change: Partial<ErrorRecord>): ErrorRecord => ({ message: "Context is stopped", line: "", at: 1000, offline: false, switched: false, leftAt: [], ...change });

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

describe("isLoaderLog", () => {
  test.each(["Load failed", "TypeError: Load failed", `Fetch API cannot load http://${HOST}/a/b.jpg due to access control checks.`, `/${HOST}/pdfjs/iccs/x.icc.`, `/${HOST}/assets/scans/1.jpg due to access control checks.`])("%s is Safari's log of a failed request", (message) => {
    expect(isLoaderLog(message, HOST)).toBe(true);
  });

  test.each(["TypeError: undefined is not an object (evaluating 'a.b')", "Load failed badly", `Fetch API cannot load http://${HOST}/a`, "/other.example:1/x.jpg.", "Unhandled Promise Rejection: TypeError: Load failed"])("%s is not", (message) => {
    expect(isLoaderLog(message, HOST)).toBe(false);
  });
});

describe("expectedPageError", () => {
  test("Context is stopped passes when the page was leaving within seconds, before or after the error", () => {
    expect(wasLeaving(1000, [3500])).toBe(true);
    expect(wasLeaving(1000, [-1500])).toBe(true);
    expect(wasLeaving(1000, [4500])).toBe(false);
    expect(expectedPageError(record({ leftAt: [1200] }), HOST, "webkit")).toBe(true);
  });

  test("Context is stopped from a page that stays is a fault", () => {
    expect(expectedPageError(record({ leftAt: [] }), HOST, "webkit")).toBe(false);
    expect(expectedPageError(record({ leftAt: [20_000] }), HOST, "webkit")).toBe(false);
  });

  test("a log of a load of the page's own blob address passes only while its page leaves or just after a network switch", () => {
    const message = `ttp://${HOST}/e730bb16-4719-4386-8265-99c53c968c31 due to access control checks.`;
    expect(expectedPageError(record({ message, leftAt: [1200] }), HOST, "webkit")).toBe(true);
    expect(expectedPageError(record({ message, leftAt: [], offline: true }), HOST, "webkit")).toBe(false);
    expect(expectedPageError(record({ message, switched: true }), HOST, "webkit")).toBe(true);
    expect(expectedPageError(record({ message: `ttp://${HOST}/16d84cb8-e4bb-4ebc-9156-a397971f1a26.`, switched: true }), HOST, "webkit")).toBe(true);
    expect(expectedPageError(record({ message, leftAt: [1200] }), HOST, "chromium")).toBe(false);
    expect(expectedPageError(record({ message: `ttp://other.example/e730bb16-4719-4386-8265-99c53c968c31 due to access control checks.`, leftAt: [1200] }), HOST, "webkit")).toBe(false);
  });

  test("a log of a failed request passes only while the network is off or just back, or while its page leaves", () => {
    expect(expectedPageError(record({ message: "Load failed", offline: true }), HOST, "webkit")).toBe(true);
    expect(expectedPageError(record({ message: "Load failed", offline: false, leftAt: [1100] }), HOST, "webkit")).toBe(true);
    expect(expectedPageError(record({ message: "Load failed", offline: false }), HOST, "webkit")).toBe(false);
  });

  test("any other page error fails, offline or leaving or not", () => {
    expect(expectedPageError(record({ message: "TypeError: x is not a function", offline: true, leftAt: [1000] }), HOST, "webkit")).toBe(false);
  });

  test("Chromium keeps every page error", () => {
    expect(expectedPageError(record({ leftAt: [1000] }), HOST, "chromium")).toBe(false);
    expect(expectedPageError(record({ message: "Load failed", offline: true }), HOST, "chromium")).toBe(false);
  });
});

describe("cancelledByLeaving", () => {
  describe.each([
    ["webkit", "Load request cancelled", "net::ERR_ABORTED"],
    ["chromium", "net::ERR_ABORTED", "Load request cancelled"],
  ] as const)("on %s", (engine, text, other) => {
    const failure = { line: `/fonts/a.ttf: ${text}`, errorText: text, at: 1000, leftAt: [1500] };

    test("a request the engine says was cancelled passes when its page was leaving", () => {
      expect(cancelledByLeaving(failure, engine)).toBe(true);
    });

    test("it fails when the page stayed and when the text differs", () => {
      expect(cancelledByLeaving({ ...failure, leftAt: [] }, engine)).toBe(false);
      for (const errorText of ["Load failed", "net::ERR_FAILED", other]) expect(cancelledByLeaving({ ...failure, errorText }, engine)).toBe(false);
    });
  });
});
