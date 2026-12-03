// The web app smoke's account of a page that did not open (webapp-smoke-why.ts): the pure formatting.
import { describe, expect, it } from "vitest";

import { formatPageFacts, type PageFacts } from "./webapp-smoke-why.ts";

const facts: PageFacts = {
  url: "http://127.0.0.1:4000/",
  isolated: true,
  secure: true,
  types: { SharedArrayBuffer: "function", Worker: "function", WebAssembly: "object", "navigator.locks": "object", "navigator.serviceWorker": "object" },
  directory: { ok: false, error: "SecurityError: Unable to create file system" },
  syncHandle: { ok: false, error: "SecurityError: Unable to create file system" },
  screens: ["browser-cannot-run"],
  lacks: "Missing here: private file storage.",
  reason: null,
  visible: "This browser cannot run the app\n\n  Update your iPhone or iPad.",
};

describe("formatPageFacts", () => {
  it("names the screen, the isolation, the storage probes, the problems and the text", () => {
    const text = formatPageFacts(facts, ["page error: boom", "/a.js failed: net::ERR", "x", "y"]);
    expect(text).toContain('screens up: browser-cannot-run ("Missing here: private file storage.")');
    expect(text).toContain("crossOriginIsolated true, isSecureContext true; typeof SharedArrayBuffer function, Worker function, WebAssembly object");
    expect(text).toContain("storage.getDirectory(): SecurityError: Unable to create file system; sync access handle in a worker: SecurityError");
    expect(text).toContain("4 problems seen, first 3: page error: boom | /a.js failed: net::ERR | x");
    expect(text).toContain('visible text: "This browser cannot run the app Update your iPhone or iPad."');
    expect(text.split("\n")).toHaveLength(5);
  });

  it("says so when no known screen is up, a probe worked and nothing was raised", () => {
    const text = formatPageFacts({ ...facts, screens: [], lacks: null, directory: { ok: true }, syncHandle: { ok: true } }, []);
    expect(text).toContain("screens up: none of the known ones");
    expect(text).toContain("storage.getDirectory(): ok; sync access handle in a worker: ok");
    expect(text).toContain("no page error or failed request seen");
  });

  it("cuts the text at 300 characters", () => {
    expect(formatPageFacts({ ...facts, visible: "a".repeat(500) }, []).match(/visible text: "(a+)"/)?.[1]).toHaveLength(300);
  });
});
