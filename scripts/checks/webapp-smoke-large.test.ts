// The web app smoke's account of a kept large file that did not answer offline (webapp-smoke-large.ts): the pure formatting.
import { describe, expect, it } from "vitest";

import { formatLargeFacts, verifyMany, type FetchOutcome, type LargeFacts } from "./webapp-smoke-large.ts";

const facts: LargeFacts = {
  url: "http://127.0.0.1:4000/assets/assets/pdfjs/x.icc",
  worker: { controller: { script: "http://127.0.0.1:4000/sw.js", state: "activated" }, registration: { active: "activated", waiting: null, installing: null, scope: "http://127.0.0.1:4000/" } },
  cache: { cacheNames: ["mep-shell-1", "mep-files"], exact: true, ignoreSearch: true, keys: ["http://127.0.0.1:4000/assets/assets/pdfjs/x.icc"], stored: { status: 200, type: "basic", redirected: false, url: "http://127.0.0.1:4000/assets/assets/pdfjs/x.icc", headers: [["content-type", "application/octet-stream"], ["content-length", "3144"]], body: "3144 bytes read back" } },
  whole: { ok: true, status: 200, bytes: 3144, contentRange: null, coep: "require-corp" },
  range: { ok: false, error: "TypeError: Load failed" },
};

describe("formatLargeFacts", () => {
  it("names the worker, the cache, the stored response and each fetch on its own", () => {
    const text = formatLargeFacts(facts);
    expect(text).toContain("controller: http://127.0.0.1:4000/sw.js (activated); registration scope http://127.0.0.1:4000/: active activated, waiting null, installing null");
    expect(text).toContain("caches: [mep-shell-1, mep-files]; mep-files match exact: true, ignoreSearch: true; keys ending with the file's name: http://127.0.0.1:4000/assets/assets/pdfjs/x.icc");
    expect(text).toContain("stored response: 200 basic for http://127.0.0.1:4000/assets/assets/pdfjs/x.icc, headers content-type: application/octet-stream; content-length: 3144; body 3144 bytes read back");
    expect(text).toContain("the whole fetch answered 200 with 3144 bytes, COEP require-corp; the range fetch was rejected: TypeError: Load failed");
    expect(text.split("\n")).toHaveLength(5);
  });

  it("says so when there is no controller, no registration, no key and no stored response", () => {
    const text = formatLargeFacts({ ...facts, worker: { controller: null, registration: null }, cache: { cacheNames: [], exact: false, ignoreSearch: false, keys: [], stored: null } });
    expect(text).toContain("controller: none; no registration");
    expect(text).toContain("keys ending with the file's name: none");
    expect(text).toContain("stored response: none");
  });
});

describe("verifyMany", () => {
  const whole: FetchOutcome = { ok: true, status: 200, bytes: 3144, contentRange: null, coep: "require-corp" };
  const part: FetchOutcome = { ok: true, status: 206, bytes: 10, contentRange: "bytes 0-9/3144", coep: "require-corp" };

  it("accepts a run of whole answers and a run of range answers of the right size", () => {
    expect(verifyMany("whole", [whole, whole], { range: false, size: 3144 })).toBeNull();
    expect(verifyMany("range", [part, part], { range: true, size: 3144 })).toBeNull();
  });

  it("names the first fetch that was rejected, short, or answered a part for a whole", () => {
    expect(verifyMany("whole", [whole, { ok: false, error: "TypeError: Load failed" }], { range: false, size: 3144 })).toBe("whole fetch 2 of 2 was rejected: TypeError: Load failed");
    expect(verifyMany("whole", [{ ...whole, bytes: 10 }], { range: false, size: 3144 })).toContain("whole fetch 1 of 1 answered 200 with 10 bytes");
    expect(verifyMany("whole", [part], { range: false, size: 3144 })).toContain("answered 206");
    expect(verifyMany("range", [{ ...part, contentRange: "bytes 0-9/9" }], { range: true, size: 3144 })).toContain("content-range bytes 0-9/9");
  });

  it("fails a run in which nothing was fetched", () => {
    expect(verifyMany("range", [], { range: true, size: 3144 })).toBe("no range fetch was made");
  });
});
